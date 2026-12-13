function validateWorkload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return ["Invalid workload body"];
  const errors = [];
  if (typeof body.name !== "string" || !body.name.trim() || body.name.length > 120) errors.push("Name must contain 1–120 characters");
  if (typeof body.type !== "string" || !["cpu","gpu","flexible","critical","urgent","batch","realtime","real-time"].includes(body.type.toLowerCase())) errors.push("Unsupported workload type");
  for (const field of ["cpu","memory"]) {
    if (typeof body[field] !== "number" || !Number.isFinite(body[field]) || body[field] <= 0) errors.push(field + " must be a positive number");
  }
  if (body.deadline && !Number.isFinite(Date.parse(body.deadline))) errors.push("Invalid deadline");
  return errors;
}
module.exports = { validateWorkload };
