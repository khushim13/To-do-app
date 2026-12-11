import axios from "axios";
import config from "../config/config";

const API_URL = config.API_URL;

function extractErrorMessage(error, fallback) {
  return (
    (error &&
      error.response &&
      error.response.data &&
      error.response.data.message) ||
    fallback
  );
}

// Fetch tasks with optional query filters
export const fetchTasks = async (params = {}) => {
  try {
    const response = await axios.get(API_URL, { params });
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Error fetching tasks"));
  }
};

// Add task
export const addTask = async (taskData) => {
  try {
    const payload =
      typeof taskData === "string"
        ? { title: taskData }
        : taskData;
    const response = await axios.post(API_URL, payload);
    return response.status === 201 ? response.data : null;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Error adding task"));
  }
};

// Update task details
export const updateTask = async (id, updates) => {
  try {
    const response = await axios.put(`${API_URL}/${id}`, updates);
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Error updating task"));
  }
};

// Mark task as done or reopen
export const markTaskAsDone = async (id, completed = true) => {
  try {
    const response = await axios.patch(`${API_URL}/${id}`, { completed });
    return response.status === 200 ? response.data : null;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Error updating task status"));
  }
};

// Delete task
export const deleteTask = async (id) => {
  try {
    const response = await axios.delete(`${API_URL}/${id}`);
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Error deleting task"));
  }
};

// Clear all completed tasks
export const clearCompletedTasks = async () => {
  try {
    const response = await axios.delete(`${API_URL}/completed`);
    return response.data;
  } catch (error) {
    throw new Error(
      extractErrorMessage(error, "Error clearing completed tasks")
    );
  }
};

// Add subtask
export const addSubtask = async (taskId, title) => {
  try {
    const response = await axios.post(`${API_URL}/${taskId}/subtasks`, {
      title,
    });
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Error adding subtask"));
  }
};

// Update subtask (toggle completed or rename)
export const updateSubtask = async (taskId, subtaskId, updates) => {
  try {
    const response = await axios.patch(
      `${API_URL}/${taskId}/subtasks/${subtaskId}`,
      updates
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Error updating subtask"));
  }
};

// Delete subtask
export const deleteSubtask = async (taskId, subtaskId) => {
  try {
    const response = await axios.delete(
      `${API_URL}/${taskId}/subtasks/${subtaskId}`
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "Error deleting subtask"));
  }
};
