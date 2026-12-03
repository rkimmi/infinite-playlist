import { auth } from "@infinite-playlist/auth";

export type Session = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

/**
 * Endpoint authentication wrapper.
 * Wraps a route handler so it can only run with a valid session.
 */
export function withSession<Context>(
  handler: (request: Request, session: Session, context: Context) => Response | Promise<Response>,
) {
  return async (request: Request, context: Context): Promise<Response> => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) {
      return Response.json({ error: "Unauthorised" }, { status: 401 });
    }
    return handler(request, session, context);
  };
}
