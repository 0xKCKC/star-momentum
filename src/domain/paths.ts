/** Path of a project's static page relative to the site root, e.g. "repo/owner/name/". */
export function projectPath(fullName: string): string {
  const [owner, name] = fullName.toLowerCase().split('/')
  return `repo/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/`
}
