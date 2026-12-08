import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { jsonError, requireClassSession, route } from "@/lib/api";

export const GET = route<{ params: Promise<{ id: string }> }>(async (request, { params }) => {
  const { id: classId } = await params;
  await requireClassSession(classId);
  const search = new URL(request.url).searchParams;
  const page = Math.max(1, Math.floor(Number(search.get("page")) || 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(Number(search.get("pageSize")) || 20)));
  const from = search.get("from") || undefined;
  const to = search.get("to") || undefined;
  const fromTime = from ? new Date(`${from}T00:00:00`).getTime() : undefined;
  const toTime = to ? new Date(`${to}T23:59:59.999`).getTime() : undefined;
  if ((from && fromTime === undefined) || (to && toTime === undefined)) return jsonError("日期格式无效");
  const filterType = search.get("type") || undefined;
  const studentId = search.get("studentId") || undefined;
  const reasonId = search.get("reasonId") || undefined;
  const db = getDb();

  // Student records and group currency records share the filters except for the
  // student scope, so each arm builds its own WHERE clause with its own aliases.
  const buildFilter = (scope: "student" | "group") => {
    const alias = scope === "student" ? "r" : "gr";
    const where = [scope === "student" ? "s.class_id = ?" : "g.class_id = ?"];
    const args: (string | number)[] = [classId];
    if (scope === "student" && studentId) {
      where.push("r.student_id = ?");
      args.push(studentId);
    }
    if (reasonId) {
      where.push(`${alias}.reason_id = ?`);
      args.push(reasonId);
    }
    if (fromTime) {
      where.push(`${alias}.created_at >= ?`);
      args.push(fromTime);
    }
    if (toTime) {
      where.push(`${alias}.created_at <= ?`);
      args.push(toTime);
    }
    if (filterType === "add") where.push(`${alias}.delta > 0`);
    if (filterType === "subtract") where.push(`${alias}.delta < 0`);
    return { where: where.join(" AND "), args };
  };
  const studentFilter = buildFilter("student");
  const groupFilter = buildFilter("group");
  const includeGroups = !studentId;

  const studentSelect = `
    SELECT r.id, 'student' AS targetType, r.student_id AS targetId, s.name AS targetName,
      r.reason_id AS reasonId, r.reason_name AS reasonName, r.group_name AS groupName,
      r.delta, r.client_id AS clientId, r.created_at AS createdAt
    FROM credit_records r JOIN students s ON s.id = r.student_id
    WHERE ${studentFilter.where}`;
  const groupSelect = `
    SELECT gr.id, 'group' AS targetType, gr.group_id AS targetId, g.name AS targetName,
      gr.reason_id AS reasonId, gr.reason_name AS reasonName, '—' AS groupName,
      gr.delta, gr.client_id AS clientId, gr.created_at AS createdAt
    FROM group_credit_records gr JOIN groups_table g ON g.id = gr.group_id
    WHERE ${groupFilter.where}`;
  const selects = includeGroups ? `${studentSelect} UNION ALL ${groupSelect}` : studentSelect;
  const args = includeGroups ? [...studentFilter.args, ...groupFilter.args] : studentFilter.args;

  const total = includeGroups
    ? (
        db
          .prepare(
            `SELECT (SELECT COUNT(*) FROM credit_records r JOIN students s ON s.id = r.student_id WHERE ${studentFilter.where})
              + (SELECT COUNT(*) FROM group_credit_records gr JOIN groups_table g ON g.id = gr.group_id WHERE ${groupFilter.where}) AS count`,
          )
          .get(...args) as { count: number }
      ).count
    : (
        db
          .prepare(
            `SELECT COUNT(*) AS count FROM credit_records r JOIN students s ON s.id = r.student_id WHERE ${studentFilter.where}`,
          )
          .get(...args) as { count: number }
      ).count;
  const records = db
    .prepare(`${selects} ORDER BY createdAt DESC LIMIT ? OFFSET ?`)
    .all(...args, pageSize, (page - 1) * pageSize);
  return NextResponse.json({ records, total, page, pageSize });
});
