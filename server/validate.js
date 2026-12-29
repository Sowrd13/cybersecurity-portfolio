'use strict';

// Limits mirror the form in contact.html. The server never trusts the browser,
// so every rule is checked again here.
const LIMITS = { name: 80, email: 120, subject: 120, messageMin: 10, messageMax: 2000 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Line breaks in single-line fields would allow email header injection.
const ONE_LINE = /[\r\n\u2028\u2029]/;

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateContact(body) {
  const input = body && typeof body === 'object' ? body : {};
  const value = {
    name: clean(input.name),
    email: clean(input.email),
    subject: clean(input.subject),
    message: clean(input.message).replace(/\r\n/g, '\n')
  };
  const errors = {};

  if (!value.name) errors.name = 'Please enter your name.';
  else if (value.name.length > LIMITS.name) errors.name = 'Your name is too long.';
  else if (ONE_LINE.test(value.name)) errors.name = 'Your name cannot contain line breaks.';

  if (!value.email) errors.email = 'Please enter your email address.';
  else if (value.email.length > LIMITS.email || !EMAIL.test(value.email) || ONE_LINE.test(value.email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!value.subject) errors.subject = 'Please enter a subject.';
  else if (value.subject.length > LIMITS.subject) errors.subject = 'Your subject is too long.';
  else if (ONE_LINE.test(value.subject)) errors.subject = 'Your subject cannot contain line breaks.';

  if (!value.message) errors.message = 'Please enter a message.';
  else if (value.message.length < LIMITS.messageMin) errors.message = 'Your message is too short. Please write at least 10 characters.';
  else if (value.message.length > LIMITS.messageMax) errors.message = 'Your message is too long.';

  return { ok: Object.keys(errors).length === 0, errors, value };
}

module.exports = { validateContact, LIMITS };
