

require('dotenv').config();

const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const { getMiniCompletion } = require('./util/ai');

const app = express();
const PORT = process.env.PORT || 3000;
const cors = require('cors');

app.use(cors());
app.use(bodyParser.json());

// Load skill registry
const registryPath = path.join(__dirname, 'registry.json');
let skills = [];
try {
	skills = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
} catch (e) {
	console.error('Failed to load skill registry:', e);
}

// POST endpoint to receive a command

app.post('/command', async (req, res) => {
	const { command } = req.body;
	if (!command) {
		return res.status(400).json({ error: 'No command provided' });
	}
	console.log('Received command:', command);

	// Find matching skill (case-insensitive, startsWith, including alternates)
	let skill = null;
	let matchedCommand = null;
	for (const s of skills) {
		const allCommands = [s.start_command, ...(s.alternate_start_commands || [])];
		for (const cmd of allCommands) {
			if (command.toLowerCase().startsWith(cmd.toLowerCase())) {
				skill = s;
				matchedCommand = cmd;
				break;
			}
		}
		if (skill) break;
	}
	let responseObj = null;
	if (!skill) {
		// No skill found, use AI service
		try {
			const aiResponse = await getMiniCompletion(command);
			responseObj = { response: aiResponse };
		} catch (e) {
			console.error('AI service error:', e);
			responseObj = { response: "I didn't find that skill, and the AI service failed." };
		}
	} else {
		// Remove the matched command from the command to get the argument
		const arg = command.slice(matchedCommand.length).trim();
		// Dynamically require and call the skill
		let skillHandler;
		try {
			const skillPath = path.join(__dirname, skill.file_path);
			if (!fs.existsSync(skillPath)) {
				throw new Error(`Skill file not found: ${skillPath}`);
			}
			skillHandler = require(skillPath);
		} catch (e) {
			console.error('Failed to load skill handler:', e);
			responseObj = { response: "There was an error loading the skill." };
		}
		// Call the skill handler
		if (!responseObj) {
			try {
				if (typeof skillHandler === 'function') {
					req.skillArg = arg;
					// Wrap skill handler to capture response
					responseObj = await new Promise((resolve) => {
						// Patch res.json to intercept
						const origJson = res.json.bind(res);
						res.json = (data) => { resolve(data); };
						skillHandler(req, res);
						// Restore after
						res.json = origJson;
					});
				} else {
					responseObj = { response: "Skill handler is not a function." };
				}
			} catch (e) {
				console.error('Error running skill:', e);
				responseObj = { response: "There was an error running the skill." };
			}
		}
	}

	return res.json(responseObj);
});

app.listen(PORT, () => {
	console.log(`Server listening on port ${PORT}`);
});
