import { camel } from '../utils.js';

export function createReferenceService(repository) {
  return {
    categories: async () => camel(await repository.categories()),
    universities: async () => camel(await repository.universities()),
    majors: async () => camel(await repository.majors()),
    courses: async filters => camel(await repository.courses(filters)),
  };
}
