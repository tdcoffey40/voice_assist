
module.exports = function getTimeSkill(req, res) {
  const now = new Date();
  const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  res.json({
    response: `The current time is ${timeString}.`
  });
};
