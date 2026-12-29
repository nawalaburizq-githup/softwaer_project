/**
 * A tiny Inversion-of-Control container.
 *  - register(name, factory): says HOW to build something (factory receives the container).
 *  - resolve(name): builds it lazily, once (singleton), and caches it.
 * Classes never create their own dependencies; they receive them in the constructor
 * and this container (the "composition root") is the only place that wires them.
 */
export class Container {
  #factories = new Map();
  #instances = new Map();
  #resolving = [];

  register(name, factory) {
    if (typeof factory !== 'function') throw new TypeError(`Container.register("${name}") needs a factory function`);
    this.#factories.set(name, factory);
    this.#instances.delete(name);
    return this;
  }

  has(name) { return this.#factories.has(name); }

  resolve(name) {
    if (this.#instances.has(name)) return this.#instances.get(name);
    const factory = this.#factories.get(name);
    if (!factory) throw new Error(`Container: "${name}" is not registered`);
    if (this.#resolving.includes(name)) {
      throw new Error(`Container: circular dependency ${[...this.#resolving, name].join(' -> ')}`);
    }
    this.#resolving.push(name);
    try {
      const instance = factory(this);
      this.#instances.set(name, instance);
      return instance;
    } finally {
      this.#resolving.pop();
    }
  }
}
