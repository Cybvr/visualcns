/*
 * Lets our own server code call a route for someone who isn't there, as a campaign run
 * does. Kept in memory beside the request itself, so nothing sent from outside can claim it.
 */
const acting = new WeakMap<Request, string>()

export function actAs(request: Request, uid: string) {
  acting.set(request, uid)
  return request
}

export const actingUser = (request: Request) => acting.get(request) ?? ""
