'use strict';

const CATEGORIES = ['Technical', 'Cultural', 'Sports', 'Gaming'];
const DEPARTMENTS = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'MBA'];
const ROLES = { STUDENT: 'student', ORGANISER: 'organiser' };

// Leaderboard points per podium position.
const POINTS = { 1: 10, 2: 6, 3: 3 };

// An event is "Filling Fast" once this share of its capacity is taken.
const FILLING_FAST_RATIO = 0.7;

const STATUS = {
  OPEN: 'Open',
  FILLING_FAST: 'Filling Fast',
  CLOSED: 'Closed',
  COMPLETED: 'Completed',
};

module.exports = { CATEGORIES, DEPARTMENTS, ROLES, POINTS, FILLING_FAST_RATIO, STATUS };
