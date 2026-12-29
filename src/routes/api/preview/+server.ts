import {
  ForbiddenError,
  NotFoundError,
  ParsingError,
  RepositoryNotFoundError,
} from "@prismicio/client";
import { redirectToPreviewURL } from "@prismicio/svelte/kit";
import { error } from "@sveltejs/kit";
import { createClient, linkResolver } from "$lib/prismicio";
import type { RequestHandler } from "./$types";

/** Prismic refusing what the link asked for: an unknown or expired token, or a
 *  document id it cannot find or parse. A missing repository, a failed request
 *  or a response Prismic does not explain is not blamed on the link: 500. */
const isBadLink = (err: unknown) =>
  (err instanceof ForbiddenError || err instanceof ParsingError || err instanceof NotFoundError) &&
  !(err instanceof RepositoryNotFoundError);

export const GET: RequestHandler = async ({ fetch, request, cookies }) => {
  const client = createClient({ fetch });

  try {
    return await redirectToPreviewURL({
      client: {
        resolvePreviewURL: (args) => client.resolvePreviewURL({ ...args, linkResolver }),
      },
      request,
      cookies,
    });
  } catch (err) {
    if (isBadLink(err)) error(400, "This preview link is not valid or has expired");
    throw err;
  }
};
