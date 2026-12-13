// Legacy compatibility entry point; use config/database.cjs for new code.
module.exports = require("./database.cjs").connectDatabase;
