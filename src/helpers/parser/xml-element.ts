/**
 * The objects the XML body parser built for elements. The parser adds its own keys to them ('@ns',
 * '@attrs'), which a strict shape() has to let through, but only on these objects: in a JSON body
 * the same keys are data the client wrote.
 */
const xmlElements: WeakSet<object> = new WeakSet<object>();

export function markXmlElement<T extends object>(element: T): T {
  xmlElements.add(element);
  return element;
}

export function isXmlElement(value: unknown): boolean {
  return value !== null && typeof value === 'object' && xmlElements.has(value);
}
