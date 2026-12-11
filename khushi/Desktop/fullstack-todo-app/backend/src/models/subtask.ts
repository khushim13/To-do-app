import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../config/db";

export interface SubtaskAttributes {
  id: number;
  taskId: number;
  title: string;
  completed: boolean;
}

export interface SubtaskCreationAttributes
  extends Optional<SubtaskAttributes, "id" | "completed"> {}

class Subtask
  extends Model<SubtaskAttributes, SubtaskCreationAttributes>
  implements SubtaskAttributes
{
  public id!: number;
  public taskId!: number;
  public title!: string;
  public completed!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Subtask.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    taskId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "tasks",
        key: "id",
      },
      onDelete: "CASCADE",
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    completed: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    sequelize,
    tableName: "subtasks",
    timestamps: true,
  }
);

export default Subtask;
