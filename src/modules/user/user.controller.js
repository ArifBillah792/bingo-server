export function getMe(req, res) {
  const { id, name, email, phone, role } = req.user;
  res.json({ data: { id, name, email, phone, role } });
}
