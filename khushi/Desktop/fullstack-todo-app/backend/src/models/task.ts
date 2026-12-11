import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../config/db";

export type TaskPriority = "low" | "medium" | "high";
export type TaskRecurrence = "none" | "daily" | "weekly" | "monthly";

export interface TaskAttributes {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
  priority: TaskPriority;
  dueDate: string | null;
  recurrence: TaskRecurrence;
  category: string;
  completedAt: Date | null;
}

export interface TaskCreationAttributes
  extends Optional<
    TaskAttributes,
    "id" | "description" | "completed" | "priority" | "dueDate" | "recurrence" | "category" | "completedAt"
  > {}

class Task extends Model<TaskAttributes, TaskCreationAttributes> implements TaskAttributes {
  public id!: number;
  public title!: string;
  public description!: string | null;
  public completed!: boolean;
  public priority!: TaskPriority;
  public dueDate!: string | null;
  public recurrence!: TaskRecurrence;
  public category!: string;
  public completedAt!: Date | null;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Task.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      defaultValue: "",
    },
    completed: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    priority: {
      type: DataTypes.ENUM("low", "medium", "high"),
      allowNull: false,
      defaultValue: "medium",
    },
    dueDate: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      defaultValue: null,
    },
    recurrence: {
      type: DataTypes.ENUM("none", "daily", "weekly", "monthly"),
      allowNull: false,
      defaultValue: "none",
    },
    category: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: "General",
    },
    completedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
  },
  {
    sequelize,
    tableName: "tasks",
    timestamps: true,
  }
);

export default Task;
