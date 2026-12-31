"use strict";
/* Start and end dates for a hosted popup, used by the Worker and by server/.
   The server decides, not the embed: every release already pasted on a site
   honours the dates, and a visitor's wrong clock cannot change them. */
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

function time(value) {
  return typeof value === "string" && ISO.test(value) ? Date.parse(value) : NaN;
}

// null when the dates can be saved, otherwise the message the studio shows.
function scheduleError(schedule) {
  if (schedule == null) return null;
  if (typeof schedule !== "object" || Array.isArray(schedule)) return "schedule must be an object";
  if (Object.keys(schedule).some(k => k !== "start" && k !== "end")) return "Invalid schedule";
  const { start, end } = schedule;
  if (start != null && Number.isNaN(time(start))) return "The start date is not a valid date";
  if (end != null && Number.isNaN(time(end))) return "The end date is not a valid date";
  if (start != null && end != null && time(end) <= time(start)) return "The end date must be after the start date";
  return null;
}

function scheduleState(schedule, now = Date.now()) {
  if (!schedule) return "live";
  if (now < time(schedule.start)) return "waiting";
  if (now >= time(schedule.end)) return "ended";
  return "live";
}

/* What an install receives outside its dates: a config that no device shows.
   An empty answer would make the embed warn about a missing popup, and the
   real config would let anyone read an offer before it starts. */
function publicConfig(cfg, now = Date.now()) {
  const { schedule, ...rest } = cfg;
  if (scheduleState(schedule, now) === "live") return rest;
  return {
    v: 1, id: cfg.id, name: cfg.name, placement: "modal", trigger: { type: "load" }, frequency: "always",
    pages: { mode: "all" }, devices: { desktop: false, mobile: false }, theme: {}, content: {}
  };
}

module.exports = { scheduleError, scheduleState, publicConfig };
