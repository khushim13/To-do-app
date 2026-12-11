const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { PassThrough } = require("node:stream");

// Set env defaults before loading app/db
process.env.DB_NAME = process.env.DB_NAME || "todo_db";
process.env.DB_USER = process.env.DB_USER || "root";
process.env.DB_PASS = process.env.DB_PASS || "test";
process.env.DB_HOST = process.env.DB_HOST || "localhost";

const {
  isValidDateOnly,
  getNextDueDate,
  getTodayDateOnly,
} = require("../dist/utils/dateUtils");
const { Task, Subtask } = require("../dist/models");
const app = require("../dist/app").default;

// In-memory store backing mocked Sequelize Task and Subtask models
let nextTaskId = 1;
let nextSubtaskId = 1;
let taskStore = [];
let subtaskStore = [];

function attachSubtaskMethods(record) {
  return {
    ...record,
    async save() {
      const idx = subtaskStore.findIndex((s) => s.id === record.id);
      if (idx !== -1) {
        subtaskStore[idx] = { ...subtaskStore[idx], ...this, updatedAt: new Date() };
      }
      return this;
    },
    async destroy() {
      subtaskStore = subtaskStore.filter((s) => s.id !== record.id);
    },
    toJSON() {
      return {
        id: this.id,
        taskId: this.taskId,
        title: this.title,
        completed: this.completed,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt,
      };
    },
  };
}

function attachTaskMethods(record) {
  const getSubtasks = () =>
    subtaskStore
      .filter((s) => s.taskId === record.id)
      .sort((a, b) => a.id - b.id)
      .map(attachSubtaskMethods);

  return {
    ...record,
    get subtasks() {
      return getSubtasks();
    },
    get(key) {
      if (key === "subtasks") return getSubtasks();
      return this[key];
    },
    async save() {
      const idx = taskStore.findIndex((t) => t.id === record.id);
      if (idx !== -1) {
        taskStore[idx] = {
          ...taskStore[idx],
          title: this.title,
          description: this.description,
          completed: this.completed,
          priority: this.priority,
          dueDate: this.dueDate,
          recurrence: this.recurrence,
          category: this.category,
          completedAt: this.completedAt,
          updatedAt: new Date(),
        };
      }
      return this;
    },
    async destroy() {
      taskStore = taskStore.filter((t) => t.id !== record.id);
      subtaskStore = subtaskStore.filter((s) => s.taskId !== record.id);
    },
    toJSON() {
      return {
        id: this.id,
        title: this.title,
        description: this.description,
        completed: this.completed,
        priority: this.priority,
        dueDate: this.dueDate,
        recurrence: this.recurrence,
        category: this.category,
        completedAt: this.completedAt,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt,
        subtasks: getSubtasks().map((s) => s.toJSON()),
      };
    },
  };
}

function resetMocks() {
  nextTaskId = 1;
  nextSubtaskId = 1;
  taskStore = [];
  subtaskStore = [];

  Task.findAll = async ({ where = {} } = {}) => {
    let results = [...taskStore];
    if (where.completed !== undefined) {
      results = results.filter((t) => t.completed === where.completed);
    }
    if (where.priority !== undefined) {
      results = results.filter((t) => t.priority === where.priority);
    }
    if (where.category !== undefined) {
      results = results.filter((t) => t.category === where.category);
    }
    const orSymbol = Object.getOwnPropertySymbols(where).find((sym) =>
      String(sym).includes("or")
    );
    if (orSymbol && Array.isArray(where[orSymbol])) {
      const firstLikeObj = where[orSymbol][0];
      const likeKey = Object.getOwnPropertySymbols(firstLikeObj.title)[0];
      const pattern = String(firstLikeObj.title[likeKey])
        .replace(/^%|%$/g, "")
        .toLowerCase();
      results = results.filter(
        (t) =>
          t.title.toLowerCase().includes(pattern) ||
          (t.description || "").toLowerCase().includes(pattern) ||
          (t.category || "").toLowerCase().includes(pattern)
      );
    }
    return results
      .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
      .map(attachTaskMethods);
  };

  Task.findByPk = async (id) => {
    const found = taskStore.find((t) => t.id === Number(id));
    return found ? attachTaskMethods(found) : null;
  };

  Task.create = async (data) => {
    const now = new Date(Date.now() + nextTaskId * 10);
    const record = {
      id: nextTaskId++,
      title: data.title,
      description: data.description ?? "",
      completed: Boolean(data.completed ?? false),
      priority: data.priority ?? "medium",
      dueDate: data.dueDate ?? null,
      recurrence: data.recurrence ?? "none",
      category: data.category ?? "General",
      completedAt: data.completedAt ?? null,
      createdAt: now,
      updatedAt: now,
    };
    taskStore.push(record);
    return attachTaskMethods(record);
  };

  Task.destroy = async ({ where = {} } = {}) => {
    const before = taskStore.length;
    if (where.completed !== undefined) {
      const removedIds = new Set(
        taskStore.filter((t) => t.completed === where.completed).map((t) => t.id)
      );
      taskStore = taskStore.filter((t) => t.completed !== where.completed);
      subtaskStore = subtaskStore.filter((s) => !removedIds.has(s.taskId));
    }
    return before - taskStore.length;
  };

  Subtask.create = async (data) => {
    const now = new Date(Date.now() + nextSubtaskId * 10);
    const record = {
      id: nextSubtaskId++,
      taskId: Number(data.taskId),
      title: data.title,
      completed: Boolean(data.completed ?? false),
      createdAt: now,
      updatedAt: now,
    };
    subtaskStore.push(record);
    return attachSubtaskMethods(record);
  };

  Subtask.findOne = async ({ where = {} } = {}) => {
    const found = subtaskStore.find(
      (s) => s.id === Number(where.id) && s.taskId === Number(where.taskId)
    );
    return found ? attachSubtaskMethods(found) : null;
  };
}

async function request(appInstance, method, path, body) {
  const payload = body !== undefined ? JSON.stringify(body) : "";
  const socket = new PassThrough();
  socket.remoteAddress = "127.0.0.1";
  socket.cork = () => {};
  socket.uncork = () => {};

  const req = new http.IncomingMessage(socket);
  req.method = method;
  req.url = path;
  req.headers = payload
    ? {
        "content-type": "application/json",
        "content-length": String(Buffer.byteLength(payload)),
      }
    : {};

  if (payload) {
    req.push(payload);
  }
  req.push(null);

  return new Promise((resolve, reject) => {
    const res = new http.ServerResponse(req);
    const chunks = [];
    res.write = (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = (chunk) => {
      if (chunk) res.write(chunk);
      const raw = Buffer.concat(chunks).toString("utf8");
      const sep = "\r\n\r\n";
      const sepIdx = raw.indexOf(sep);
      const bodyStr = sepIdx !== -1 ? raw.slice(sepIdx + sep.length) : raw;
      let parsed = bodyStr;
      try {
        parsed = bodyStr ? JSON.parse(bodyStr) : null;
      } catch (_) {}
      resolve({ status: res.statusCode, body: parsed });
    };

    appInstance(req, res, (err) => {
      if (err) reject(err);
      else resolve({ status: res.statusCode, body: null });
    });
  });
}

test("dateUtils validates dates and computes next recurring due dates", () => {
  assert.equal(isValidDateOnly("2026-12-08"), true);
  assert.equal(isValidDateOnly("2026-02-29"), false);
  assert.equal(isValidDateOnly("2024-02-29"), true);
  assert.equal(isValidDateOnly("12-08-2026"), false);

  assert.equal(getNextDueDate("2026-12-08", "daily"), "2026-12-09");
  assert.equal(getNextDueDate("2026-12-08", "weekly"), "2026-12-15");
  assert.equal(getNextDueDate("2026-01-31", "monthly"), "2026-02-28");
  assert.equal(getNextDueDate("2024-01-31", "monthly"), "2024-02-29");
  assert.equal(getNextDueDate("2026-12-20", "monthly"), "2027-01-20");
  assert.equal(getNextDueDate("2026-12-08", "none"), "2026-12-08");

  const today = getTodayDateOnly();
  assert.equal(isValidDateOnly(today), true);
  assert.ok(getNextDueDate(null, "daily"));
});

test("Task and Subtask REST API full lifecycle", async () => {
  resetMocks();
  const server = app;

  {
    // 1. Validation checks on POST
    const badTitle = await request(server, "POST", "/api/tasks", { title: "   " });
    assert.equal(badTitle.status, 400);

    const badPriority = await request(server, "POST", "/api/tasks", {
      title: "Test",
      priority: "urgent",
    });
    assert.equal(badPriority.status, 400);

    const badDate = await request(server, "POST", "/api/tasks", {
      title: "Test",
      dueDate: "2026-02-30",
    });
    assert.equal(badDate.status, 400);

    // 2. Create tasks with priorities, categories, due dates, recurrence, subtasks
    const t1 = await request(server, "POST", "/api/tasks", {
      title: "Prepare quarterly report",
      description: "Compile Q4 metrics",
      priority: "high",
      dueDate: "2026-12-10",
      recurrence: "weekly",
      category: "Work",
      subtasks: ["Gather numbers", "Review charts"],
    });
    assert.equal(t1.status, 201);
    assert.equal(t1.body.priority, "high");
    assert.equal(t1.body.category, "Work");
    assert.equal(t1.body.subtasks.length, 2);

    const t2 = await request(server, "POST", "/api/tasks", {
      title: "Buy groceries",
      priority: "low",
      dueDate: "2026-12-09",
      category: "Shopping",
    });
    assert.equal(t2.status, 201);

    // 3. Filtering, searching, sorting
    const highOnly = await request(
      server,
      "GET",
      "/api/tasks?priority=high&category=Work"
    );
    assert.equal(highOnly.status, 200);
    assert.equal(highOnly.body.length, 1);
    assert.equal(highOnly.body[0].id, t1.body.id);

    const searchRes = await request(server, "GET", "/api/tasks?search=groceries");
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.length, 1);
    assert.equal(searchRes.body[0].id, t2.body.id);

    const sortDue = await request(server, "GET", "/api/tasks?sortBy=dueDate");
    assert.equal(sortDue.status, 200);
    assert.equal(sortDue.body[0].id, t2.body.id);
    assert.equal(sortDue.body[1].id, t1.body.id);

    // 4. Edit task
    const edited = await request(server, "PUT", `/api/tasks/${t2.body.id}`, {
      title: "Buy organic groceries",
      priority: "medium",
    });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.title, "Buy organic groceries");
    assert.equal(edited.body.priority, "medium");

    // 5. Subtask CRUD
    const subAdded = await request(
      server,
      "POST",
      `/api/tasks/${t1.body.id}/subtasks`,
      { title: "Send draft" }
    );
    assert.equal(subAdded.status, 201);

    const subToggled = await request(
      server,
      "PATCH",
      `/api/tasks/${t1.body.id}/subtasks/${subAdded.body.id}`,
      { completed: true }
    );
    assert.equal(subToggled.status, 200);
    assert.equal(subToggled.body.completed, true);

    const subDeleted = await request(
      server,
      "DELETE",
      `/api/tasks/${t1.body.id}/subtasks/${subAdded.body.id}`
    );
    assert.equal(subDeleted.status, 200);

    // 6. Complete recurring task -> marks done + creates next weekly occurrence with unchecked subtasks
    const completedRes = await request(
      server,
      "PATCH",
      `/api/tasks/${t1.body.id}`,
      { completed: true }
    );
    assert.equal(completedRes.status, 200);
    assert.equal(completedRes.body.completed, true);
    assert.ok(completedRes.body.nextTask);
    assert.equal(completedRes.body.nextTask.dueDate, "2026-12-17");
    assert.equal(completedRes.body.nextTask.completed, false);
    assert.equal(completedRes.body.nextTask.subtasks.length, 2);
    assert.equal(
      completedRes.body.nextTask.subtasks.every((s) => s.completed === false),
      true
    );

    // 7. Reopen task
    const reopened = await request(
      server,
      "PATCH",
      `/api/tasks/${t1.body.id}`,
      { completed: false }
    );
    assert.equal(reopened.status, 200);
    assert.equal(reopened.body.completed, false);

    // 8. Complete t2 and clear completed
    await request(server, "PATCH", `/api/tasks/${t2.body.id}`);
    const cleared = await request(server, "DELETE", "/api/tasks/completed");
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.deletedCount, 1);

    // 9. Delete task & 404 handling
    const delRes = await request(server, "DELETE", `/api/tasks/${t1.body.id}`);
    assert.equal(delRes.status, 200);

    const notFound = await request(server, "DELETE", `/api/tasks/${t1.body.id}`);
    assert.equal(notFound.status, 404);

    const badId = await request(server, "DELETE", "/api/tasks/abc");
    assert.equal(badId.status, 400);
  }
});
