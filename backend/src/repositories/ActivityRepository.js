export class ActivityRepository {
  constructor(mongo) { this.mongo = mongo; }

  insert(doc) {
    return this.mongo().collection('activity_logs').insertOne(doc);
  }
}
