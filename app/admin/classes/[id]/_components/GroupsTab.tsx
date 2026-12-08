"use client";

import { Button, Table } from "antd";
import { ArrowDown, ArrowUp, Edit3, LayoutGrid, Plus } from "lucide-react";
import { StatusTag } from "@/components/StatusTag";
import { DeletedToggle, StatusActions } from "@/components/StatusActions";
import type { GroupItem, Student } from "@/lib/types";

function Amount({ value }: { value: number }) {
  return (
    <span className={value > 0 ? "balance-positive" : value < 0 ? "balance-negative" : "muted"}>
      {value > 0 ? "+" : ""}
      {value}
    </span>
  );
}

export function GroupsTab({
  groups,
  students,
  groupModal,
  showDeleted,
  setShowDeleted,
  onOpenGrouping,
  onGroupAction,
}: {
  groups: GroupItem[];
  students: Student[];
  groupModal: {
    editing: GroupItem | undefined;
    form: { submit: () => void };
    openModal: (record?: GroupItem) => void;
  };
  showDeleted: boolean;
  setShowDeleted: (value: boolean) => void;
  onOpenGrouping: () => void;
  onGroupAction: (groupId: string, action: string, extra?: Record<string, unknown>) => void;
}) {
  const memberTotals = new Map<string, number>();
  for (const student of students) {
    if (student.status !== 1 || !student.groupId) continue;
    memberTotals.set(student.groupId, (memberTotals.get(student.groupId) ?? 0) + student.balance);
  }
  return (
    <>
      <div className="data-toolbar">
        <Button type="primary" icon={<Plus size={15} />} onClick={() => groupModal.openModal()}>
          新增组别
        </Button>
        <Button icon={<LayoutGrid size={15} />} onClick={onOpenGrouping}>
          调整分组
        </Button>
      </div>
      <Table
        rowKey="id"
        dataSource={groups}
        pagination={false}
        columns={[
          {
            title: "组名",
            dataIndex: "name",
            render: value => <b>{value}</b>,
          },
          {
            title: "共同货币",
            dataIndex: "common",
            align: "right",
            render: value => <Amount value={value} />,
          },
          {
            title: "组员合计",
            align: "right",
            render: (_, item) => <Amount value={memberTotals.get(item.id) ?? 0} />,
          },
          {
            title: "小组总计",
            align: "right",
            render: (_, item) => <Amount value={item.common + (memberTotals.get(item.id) ?? 0)} />,
          },
          {
            title: "状态",
            dataIndex: "status",
            render: value => <StatusTag value={value} />,
          },
          {
            title: "操作",
            render: (_, item) => (
              <div className="inline-actions">
                <Button
                  type="text"
                  icon={<ArrowUp size={15} />}
                  title="上移"
                  onClick={() => onGroupAction(item.id, "move", { direction: "up" })}
                />
                <Button
                  type="text"
                  icon={<ArrowDown size={15} />}
                  title="下移"
                  onClick={() => onGroupAction(item.id, "move", { direction: "down" })}
                />
                <Button type="text" icon={<Edit3 size={15} />} onClick={() => groupModal.openModal(item)} />
                <StatusActions
                  status={item.status}
                  onToggle={() => onGroupAction(item.id, "status", { status: item.status === 1 ? 0 : 1 })}
                  deleteConfirm="组别将进入回收站，组内学生会保留。"
                  onDelete={() => onGroupAction(item.id, "status", { status: 2 })}
                />
              </div>
            ),
          },
        ]}
      />
      <DeletedToggle checked={showDeleted} onChange={setShowDeleted} label="显示已删除组别" />
    </>
  );
}
