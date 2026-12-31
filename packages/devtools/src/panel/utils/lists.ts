/** The list without the item, or with it added when it lacks it */
export function toggled<T>(list: T[], item: T): T[] {
  return list.includes(item)
    ? list.filter(other => other !== item)
    : [...list, item]
}
