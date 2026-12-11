import "@testing-library/jest-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import * as taskService from "./services/taskService";

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  patch: jest.fn(),
  delete: jest.fn(),
}));
jest.mock("./services/taskService");

const initialTasks = [
  {
    id: 1,
    title: "Submit quarterly budget",
    description: "Send final spreadsheet to finance",
    completed: false,
    priority: "high",
    category: "Work",
    dueDate: "2020-01-01", // overdue
    recurrence: "monthly",
    createdAt: "2026-12-01T10:00:00.000Z",
    subtasks: [
      { id: 101, taskId: 1, title: "Verify totals", completed: true },
      { id: 102, taskId: 1, title: "Export PDF", completed: false },
    ],
  },
  {
    id: 2,
    title: "Buy fresh coffee beans",
    description: "Medium roast",
    completed: true,
    priority: "low",
    category: "Shopping",
    dueDate: null,
    recurrence: "none",
    createdAt: "2026-12-02T10:00:00.000Z",
    subtasks: [],
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  taskService.fetchTasks.mockResolvedValue(initialTasks);
});

test("renders stats, tasks, overdue indicator, and supports search & status tabs", async () => {
  render(<App />);

  expect(await screen.findByText("Submit quarterly budget")).toBeInTheDocument();
  expect(screen.getByText(/Overdue ·/i)).toBeInTheDocument();
  expect(screen.getByText("1/2")).toBeInTheDocument();

  // Completed task is hidden in Active tab
  expect(screen.queryByText("Buy fresh coffee beans")).not.toBeInTheDocument();

  // Switch to Completed tab
  await userEvent.click(screen.getByRole("tab", { name: /Completed/i }));
  expect(await screen.findByText("Buy fresh coffee beans")).toBeInTheDocument();
  expect(screen.queryByText("Submit quarterly budget")).not.toBeInTheDocument();

  // Switch to All tab and search
  await userEvent.click(screen.getByRole("tab", { name: /All/i }));
  expect(screen.getByText("Submit quarterly budget")).toBeInTheDocument();
  expect(screen.getByText("Buy fresh coffee beans")).toBeInTheDocument();

  const searchInput = screen.getByLabelText("Search tasks");
  await userEvent.type(searchInput, "coffee");
  expect(screen.getByText("Buy fresh coffee beans")).toBeInTheDocument();
  expect(screen.queryByText("Submit quarterly budget")).not.toBeInTheDocument();
});

test("creates a new task with staged subtasks, priority, category, and recurrence", async () => {
  const createdTask = {
    id: 3,
    title: "Morning workout",
    description: "30 mins cardio",
    completed: false,
    priority: "medium",
    category: "Health",
    dueDate: "2026-12-20",
    recurrence: "daily",
    createdAt: "2026-12-08T10:00:00.000Z",
    subtasks: [{ id: 201, taskId: 3, title: "Warmup", completed: false }],
  };
  taskService.addTask.mockResolvedValue(createdTask);

  render(<App />);
  await screen.findByText("Submit quarterly budget");

  await userEvent.type(screen.getByLabelText(/^Title/i), "Morning workout");
  await userEvent.type(screen.getByLabelText(/^Description/i), "30 mins cardio");
  await userEvent.selectOptions(screen.getByLabelText("Category"), "Health");
  await userEvent.selectOptions(screen.getByLabelText("Repeat"), "daily");

  await userEvent.type(screen.getByLabelText(/Checklist Subtasks/i), "Warmup");
  await userEvent.click(screen.getByRole("button", { name: /Add subtask step/i }));

  await userEvent.click(screen.getByRole("button", { name: /Add Task/i }));

  await waitFor(() => {
    expect(taskService.addTask).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Morning workout",
        description: "30 mins cardio",
        category: "Health",
        recurrence: "daily",
        subtasks: ["Warmup"],
      })
    );
  });

  expect(await screen.findByText("Morning workout")).toBeInTheDocument();
});

test("supports inline task editing, subtask toggling, recurring completion, and delete", async () => {
  taskService.updateTask.mockResolvedValue({
    ...initialTasks[0],
    title: "Submit updated budget",
  });
  taskService.updateSubtask.mockResolvedValue({
    id: 102,
    taskId: 1,
    title: "Export PDF",
    completed: true,
  });
  taskService.markTaskAsDone.mockResolvedValue({
    ...initialTasks[0],
    title: "Submit updated budget",
    completed: true,
    nextTask: {
      id: 99,
      title: "Submit updated budget",
      description: "Send final spreadsheet to finance",
      completed: false,
      priority: "high",
      category: "Work",
      dueDate: "2027-02-01",
      recurrence: "monthly",
      createdAt: "2026-12-08T11:00:00.000Z",
      subtasks: [
        { id: 301, taskId: 99, title: "Verify totals", completed: false },
        { id: 302, taskId: 99, title: "Export PDF", completed: false },
      ],
    },
  });
  taskService.deleteTask.mockResolvedValue({ message: "Deleted", id: 99 });

  render(<App />);
  await screen.findByText("Submit quarterly budget");

  // Edit task inline
  await userEvent.click(screen.getByRole("button", { name: "Edit" }));
  const editTitleInput = screen.getByLabelText("Edit task title");
  await userEvent.clear(editTitleInput);
  await userEvent.type(editTitleInput, "Submit updated budget");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Submit updated budget")).toBeInTheDocument();

  // Toggle subtask
  const checkbox = screen.getByLabelText("Export PDF");
  await userEvent.click(checkbox);
  await waitFor(() => {
    expect(taskService.updateSubtask).toHaveBeenCalledWith(1, 102, {
      completed: true,
    });
  });

  // Mark recurring task Done -> next occurrence spawns into active list
  await userEvent.click(screen.getByRole("button", { name: "Done" }));
  await waitFor(() => {
    expect(screen.getByText(/Due Feb 1, 2027/i)).toBeInTheDocument();
  });

  // Two-step delete on the spawned occurrence
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() => {
    expect(taskService.deleteTask).toHaveBeenCalledWith(99);
  });
});

test("toggles dark and light theme", async () => {
  render(<App />);
  await screen.findByText("Submit quarterly budget");

  const themeBtn = screen.getByRole("button", { name: /Switch to dark mode/i });
  await userEvent.click(themeBtn);
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

  await userEvent.click(
    screen.getByRole("button", { name: /Switch to light mode/i })
  );
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
});
