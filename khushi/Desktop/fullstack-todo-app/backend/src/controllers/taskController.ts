import { Request, Response } from "express";
import taskService from "../services/taskService";
import { AppError, ValidationError } from "../utils/errors";

function parsePositiveInt(raw: string, label = "ID"): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new ValidationError(`Invalid ${label}: "${raw}"`);
  }
  return num;
}

function handleError(res: Response, error: unknown): Response {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  const message =
    error instanceof Error ? error.message : "Internal server error";
  return res.status(500).json({ message });
}

export const getTasks = async (req: Request, res: Response) => {
  try {
    const { status, priority, category, search, sortBy, limit } = req.query;
    const parsedLimit =
      typeof limit === "string" && limit.trim() !== ""
        ? Number(limit)
        : undefined;

    const tasks = await taskService.getTasks({
      status: typeof status === "string" ? status : undefined,
      priority: typeof priority === "string" ? priority : undefined,
      category: typeof category === "string" ? category : undefined,
      search: typeof search === "string" ? search : undefined,
      sortBy: typeof sortBy === "string" ? sortBy : undefined,
      limit:
        parsedLimit !== undefined && Number.isInteger(parsedLimit) && parsedLimit > 0
          ? parsedLimit
          : undefined,
    });
    res.json(tasks);
  } catch (error) {
    handleError(res, error);
  }
};

export const createTask = async (req: Request, res: Response) => {
  try {
    const {
      title,
      description,
      priority,
      dueDate,
      recurrence,
      category,
      subtasks,
    } = req.body || {};

    const task = await taskService.createTask({
      title,
      description,
      priority,
      dueDate,
      recurrence,
      category,
      subtasks,
    });
    res.status(201).json(task);
  } catch (error) {
    handleError(res, error);
  }
};

export const updateTask = async (req: Request, res: Response) => {
  try {
    const taskId = parsePositiveInt(req.params.id, "task ID");
    const task = await taskService.updateTask(taskId, req.body || {});
    res.json(task);
  } catch (error) {
    handleError(res, error);
  }
};

export const markTaskAsDone = async (req: Request, res: Response) => {
  try {
    const taskId = parsePositiveInt(req.params.id, "task ID");
    const completed =
      req.body && req.body.completed !== undefined
        ? Boolean(req.body.completed)
        : true;

    const { task, nextTask } = await taskService.markTaskAsDone(
      taskId,
      completed
    );

    const payload =
      typeof task.toJSON === "function" ? task.toJSON() : { ...task };
    res.json({
      ...payload,
      nextTask: nextTask
        ? typeof nextTask.toJSON === "function"
          ? nextTask.toJSON()
          : nextTask
        : null,
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const deleteTask = async (req: Request, res: Response) => {
  try {
    const taskId = parsePositiveInt(req.params.id, "task ID");
    const result = await taskService.deleteTask(taskId);
    res.json(result);
  } catch (error) {
    handleError(res, error);
  }
};

export const clearCompleted = async (_req: Request, res: Response) => {
  try {
    const result = await taskService.clearCompleted();
    res.json(result);
  } catch (error) {
    handleError(res, error);
  }
};

export const addSubtask = async (req: Request, res: Response) => {
  try {
    const taskId = parsePositiveInt(req.params.id, "task ID");
    const { title } = req.body || {};
    const subtask = await taskService.addSubtask(taskId, title);
    res.status(201).json(subtask);
  } catch (error) {
    handleError(res, error);
  }
};

export const updateSubtask = async (req: Request, res: Response) => {
  try {
    const taskId = parsePositiveInt(req.params.id, "task ID");
    const subtaskId = parsePositiveInt(req.params.subtaskId, "subtask ID");
    const { completed, title } = req.body || {};
    const subtask = await taskService.updateSubtask(taskId, subtaskId, {
      completed,
      title,
    });
    res.json(subtask);
  } catch (error) {
    handleError(res, error);
  }
};

export const deleteSubtask = async (req: Request, res: Response) => {
  try {
    const taskId = parsePositiveInt(req.params.id, "task ID");
    const subtaskId = parsePositiveInt(req.params.subtaskId, "subtask ID");
    const result = await taskService.deleteSubtask(taskId, subtaskId);
    res.json(result);
  } catch (error) {
    handleError(res, error);
  }
};
