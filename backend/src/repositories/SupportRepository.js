import { ObjectId } from 'mongodb';

export class SupportRepository {
  constructor(mongo) { this.messages = () => mongo().collection('support_messages'); }

  insert(message) { return this.messages().insertOne(message); }

  list(filter, page) {
    return this.messages().find(filter).sort({ createdAt: -1, _id: -1 }).skip(page * 50).limit(50).toArray();
  }

  resolve(id, filter, userId, reply) {
    const update = { status: 'resolved', resolvedBy: userId, resolvedAt: new Date() };
    if (reply) update.reply = reply;
    return this.messages().updateOne(
      { _id: new ObjectId(id), ...filter, status: 'open' }, { $set: update });
  }
}
