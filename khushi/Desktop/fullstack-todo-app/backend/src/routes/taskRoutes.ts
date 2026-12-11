import express, { Request, Response } from "express";
import {
  getTasks,
  createTask,
  updateTask,
  markTaskAsDone,
  deleteTask,
  clearCompleted,
  addSubtask,
  updateSubtask,
  deleteSubtask,
} from "../controllers/taskController";

const router = express.Router();

router.get("/tasks", async (req: Request, res: Response) => {
  await getTasks(req, res);
});

router.post("/tasks", async (req: Request, res: Response) => {
  await createTask(req, res);
});

router.delete("/tasks/completed", async (req: Request, res: Response) => {
  await clearCompleted(req, res);
});

router.put("/tasks/:id", async (req: Request, res: Response) => {
  await updateTask(req, res);
});

router.patch("/tasks/:id", async (req: Request, res: Response) => {
  await markTaskAsDone(req, res);
});

router.delete("/tasks/:id", async (req: Request, res: Response) => {
  await deleteTask(req, res);
});

router.post("/tasks/:id/subtasks", async (req: Request, res: Response) => {
  await addSubtask(req, res);
});

router.patch(
  "/tasks/:id/subtasks/:subtaskId",
  async (req: Request, res: Response) => {
    await updateSubtask(req, res);
  }
);

router.delete(
  "/tasks/:id/subtasks/:subtaskId",
  async (req: Request, res: Response) => {
    await deleteSubtask(req, res);
  }
);

export default router;
