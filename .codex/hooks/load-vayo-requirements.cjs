const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const { hook_event_name: event } = JSON.parse(readFileSync(0, 'utf8'));
const requirements = readFileSync(join(__dirname, '..', 'vayo-requirements.md'), 'utf8');

if (!requirements.trim()) {
  throw new Error('Vayo requirements file is empty.');
}

process.stdout.write(`${JSON.stringify({
  hookSpecificOutput: {
    hookEventName: event,
    additionalContext: `[Vayo requirements loaded via ${event}]\n\n${requirements}`,
  },
})}\n`);
