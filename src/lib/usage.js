import mongoose from "mongoose";

// True when at least one document in the collection has this id in the field.
// It reads the collection directly, because the request and recycling models
// are built in later phases. A missing collection simply gives false.
export async function isReferenced(collection, field, id) {
  const found = await mongoose.connection
    .collection(collection)
    .findOne({ [field]: new mongoose.Types.ObjectId(id) });
  return found !== null;
}
