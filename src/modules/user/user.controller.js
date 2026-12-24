import { updateProfile } from "./user.service.js";

const toProfile = ({ id, name, email, phone, image, role }) => ({
  id,
  name,
  email,
  phone,
  image,
  role,
});

export function getMe(req, res) {
  res.json({ data: toProfile(req.user) });
}

export async function updateMe(req, res) {
  res.json({ data: toProfile(await updateProfile(req.user._id, req.valid.body)) });
}
