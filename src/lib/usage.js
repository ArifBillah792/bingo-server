import mongoose from "mongoose";

// True when at least one document in the collection has this id in the field.
// It reads the collection by name, so categories and areas do not import the request
// module, which already imports them. A missing collection simply gives false.
export async function isReferenced(collection, field, id) {
  const found = await mongoose.connection
    .collection(collection)
    .findOne({ [field]: new mongoose.Types.ObjectId(id) });
  return found !== null;
}
