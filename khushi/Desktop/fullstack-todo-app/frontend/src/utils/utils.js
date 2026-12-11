import { toast } from "react-toastify";

export const DEFAULT_CATEGORIES = [
  "General",
  "Work",
  "Personal",
  "Shopping",
  "Health",
  "Study",
];

export const toastSuccess = (message) => {
  toast.success(message, {
    position: "top-right",
    autoClose: 3000,
  });
};

export const toastError = (message) => {
  toast.error(message, {
    position: "top-right",
    autoClose: 3000,
  });
};

export const toastInfo = (message) => {
  toast.info(message, {
    position: "top-right",
    autoClose: 3000,
  });
};

export const getTodayDateStr = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const addDaysToDateStr = (dateStr, days) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const isTaskOverdue = (task) => {
  if (!task || task.completed || !task.dueDate) return false;
  return task.dueDate < getTodayDateStr();
};

export const isTaskDueToday = (task) => {
  if (!task || task.completed || !task.dueDate) return false;
  return task.dueDate === getTodayDateStr();
};

export const formatDueDateLabel = (dueDate) => {
  if (!dueDate) return "";
  const today = getTodayDateStr();
  if (dueDate === today) return "Today";
  if (dueDate === addDaysToDateStr(today, 1)) return "Tomorrow";
  if (dueDate === addDaysToDateStr(today, -1)) return "Yesterday";

  const [y, m, d] = dueDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
};
