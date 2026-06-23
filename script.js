// script.js - Smart Study Planner
"use strict";

/* ---------------------------
   DOM references
----------------------------*/
const taskName = document.getElementById("taskName");
const taskDate = document.getElementById("taskDate");
const taskTime = document.getElementById("taskTime");
const addTaskBtn = document.getElementById("addTask");
const taskContainer = document.getElementById("taskContainer");
const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");

const calendarGrid = document.getElementById("calendarGrid");
const monthYear = document.getElementById("monthYear");
const prevMonthBtn = document.getElementById("prevMonth");
const nextMonthBtn = document.getElementById("nextMonth");
const calendarTasks = document.getElementById("calendarTasks");

/* ---------------------------
   Data storage
----------------------------*/
let tasks = JSON.parse(localStorage.getItem("tasks") || "[]");
// task object shape:
// { id: "...", name: "...", date: "YYYY-MM-DD", time: "HH:MM" | null, completed: false, notified: false }

function saveTasks() {
  localStorage.setItem("tasks", JSON.stringify(tasks));
}

/* ---------------------------
   Utility helpers
----------------------------*/
function pad(n) { return String(n).padStart(2, "0"); }

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2,8);
}

/* ---------------------------
   Render task list & progress
----------------------------*/
function renderTasks() {
  taskContainer.innerHTML = "";

  if (tasks.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No tasks yet — add one above!";
    empty.style.opacity = "0.8";
    taskContainer.appendChild(empty);
  } else {
    tasks.forEach((t) => {
      const li = document.createElement("li");
      li.className = t.completed ? "completed" : "";

      const left = document.createElement("div");
      left.style.display = "flex";
      left.style.flexDirection = "column";

      const title = document.createElement("span");
      title.textContent = t.name;
      title.style.fontWeight = "600";

      const meta = document.createElement("small");
      meta.style.opacity = "0.85";
      meta.textContent = t.date + (t.time ? ` • ${t.time}` : "");

      left.appendChild(title);
      left.appendChild(meta);

      const actions = document.createElement("div");
      actions.style.display = "flex";
      actions.style.gap = "0.4rem";

      const toggleBtn = document.createElement("button");
      toggleBtn.setAttribute("aria-label", "Toggle complete");
      toggleBtn.title = t.completed ? "Mark as not done" : "Mark as complete";
      toggleBtn.textContent = t.completed ? "↺" : "✔";
      toggleBtn.addEventListener("click", () => {
        toggleTask(t.id);
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.setAttribute("aria-label", "Delete task");
      deleteBtn.title = "Delete task";
      deleteBtn.textContent = "🗑";
      deleteBtn.addEventListener("click", () => {
        deleteTask(t.id);
      });

      actions.appendChild(toggleBtn);
      actions.appendChild(deleteBtn);

      li.appendChild(left);
      li.appendChild(actions);

      taskContainer.appendChild(li);
    });
  }

  updateProgress();
  renderCalendar(); // keep calendar in sync
}

/* ---------------------------
   Add / Toggle / Delete
----------------------------*/
function addTaskFromInputs() {
  const name = taskName.value.trim();
  const dateVal = taskDate.value;
  const timeVal = taskTime.value || null;

  if (!name) {
    alert("Please enter a task name.");
    taskName.focus();
    return;
  }
  if (!dateVal) {
    alert("Please select a due date.");
    taskDate.focus();
    return;
  }

  const newTask = {
    id: makeId(),
    name,
    date: dateVal,
    time: timeVal,
    completed: false,
    notified: false
  };

  tasks.push(newTask);
  saveTasks();
  renderTasks();

  // clear inputs
  taskName.value = "";
  taskDate.value = "";
  taskTime.value = "";
  taskName.focus();
}

function toggleTask(id) {
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return;
  tasks[idx].completed = !tasks[idx].completed;
  // If user marks complete, no need to notify
  if (tasks[idx].completed) tasks[idx].notified = true;
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  renderTasks();
}

/* ---------------------------
   Progress bar
----------------------------*/
function updateProgress() {
  if (tasks.length === 0) {
    progressFill.style.width = "0%";
    progressText.textContent = "0% Completed";
    return;
  }
  const completed = tasks.filter(t => t.completed).length;
  const percent = Math.round((completed / tasks.length) * 100);
  progressFill.style.width = percent + "%";
  progressText.textContent = `${percent}% Completed`;
}

/* ---------------------------
   Browser notifications & sound
----------------------------*/
if ("Notification" in window && Notification.permission === "default") {
  try { Notification.requestPermission(); } catch(e) { /* noop */ }
}

const alertSoundUrl = "https://www.soundjay.com/buttons/sounds/beep-07.mp3";

function playAlertSound() {
  try {
    const audio = new Audio(alertSoundUrl);
    // many browsers require user interaction to play sound;
    // attempt to play; if blocked, it will fail silently.
    audio.play().catch(() => {});
  } catch (e) {
    // ignore
  }
}

function showNotification(task) {
  const title = "Study Reminder";
  const timeText = task.time ? ` at ${task.time}` : "";
  const body = `${task.name}${timeText}`;

  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(title, { body, icon: "https://cdn-icons-png.flaticon.com/512/2991/2991106.png" });
    } catch (e) {
      // ignore failing notifications
    }
  }

  playAlertSound();
}

/* ---------------------------
   Reminders check loop
   - triggers once for each task (sets notified=true)
----------------------------*/
function checkReminders() {
  const now = new Date();

  tasks.forEach((task) => {
    if (task.completed || task.notified) return; // skip

    if (!task.time) return; // no reminder time set

    // Build a Date object for the task's scheduled time in local timezone
    const dt = new Date(`${task.date}T${task.time}`);

    // If dt is invalid, skip
    if (isNaN(dt.getTime())) return;

    const diff = dt - now; // milliseconds until scheduled time

    // Trigger when 60 seconds or fewer remain, but not if it's already passed
    if (diff > 0 && diff <= 60 * 1000) {
      showNotification(task);
      task.notified = true;
      saveTasks();
      renderTasks();
    }
  });
}

// Run check immediately on load, and then periodically
checkReminders();
setInterval(checkReminders, 30 * 1000); // every 30s

/* ---------------------------
   Calendar view
----------------------------*/
let currentDate = new Date();

function renderCalendar() {
  calendarGrid.innerHTML = "";
  calendarTasks.style.display = "none";
  calendarTasks.innerHTML = "";

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // first day of month (0 = Sunday)
  const firstDay = new Date(year, month, 1).getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();

  monthYear.textContent = currentDate.toLocaleString(undefined, { month: "long", year: "numeric" });

  // blanks for previous month days
  for (let i = 0; i < firstDay; i++) {
    const blank = document.createElement("div");
    blank.className = "calendar-blank";
    calendarGrid.appendChild(blank);
  }

  for (let d = 1; d <= lastDate; d++) {
    const box = document.createElement("div");
    box.className = "calendar-day";
    const dayNumber = document.createElement("div");
    dayNumber.textContent = d;
    dayNumber.style.fontWeight = "600";
    box.appendChild(dayNumber);

    const dateStr = `${year}-${pad(month + 1)}-${pad(d)}`;
    const dayTasks = tasks.filter(t => t.date === dateStr);

    if (dayTasks.length > 0) {
      box.classList.add("task-day");
      const badge = document.createElement("span");
      badge.textContent = dayTasks.length;
      box.appendChild(badge);
    }

    // highlight today
    const today = new Date();
    if (today.getFullYear() === year && today.getMonth() === month && today.getDate() === d) {
      box.style.boxShadow = "inset 0 0 0 2px rgba(0,86,179,0.15)";
    }

    box.addEventListener("click", () => {
      showDayTasks(dateStr);
    });

    calendarGrid.appendChild(box);
  }
}

function showDayTasks(dateStr) {
  const dayTasks = tasks.filter(t => t.date === dateStr);
  calendarTasks.innerHTML = "";

  if (dayTasks.length === 0) {
    calendarTasks.style.display = "none";
    return;
  }

  calendarTasks.style.display = "block";
  const h = document.createElement("h4");
  h.textContent = `Tasks for ${dateStr}`;
  calendarTasks.appendChild(h);

  const ul = document.createElement("ul");
  dayTasks.forEach(t => {
    const li = document.createElement("li");
    li.textContent = `${t.name}${t.time ? ` • ${t.time}` : ""}${t.completed ? " (Done)" : ""}`;
    ul.appendChild(li);
  });
  calendarTasks.appendChild(ul);
}

/* ---------------------------
   Calendar navigation
----------------------------*/
prevMonthBtn.addEventListener("click", () => {
  currentDate.setMonth(currentDate.getMonth() - 1);
  renderCalendar();
});
nextMonthBtn.addEventListener("click", () => {
  currentDate.setMonth(currentDate.getMonth() + 1);
  renderCalendar();
});

/* ---------------------------
   Event listeners
----------------------------*/
addTaskBtn.addEventListener("click", addTaskFromInputs);

// allow Enter key in taskName to add
taskName.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    addTaskFromInputs();
  }
});

/* ---------------------------
   Initialize UI on load
----------------------------*/
renderTasks();
renderCalendar();
