'use client';

// Hands the trip the server already read (app/activities/[slug]/layout.js) to
// the client trip page, so its first paint is the database row rather than the
// placeholder copy in lib/tours-data.js.
//
// The value is { row, empty }:
//   row    the published database row, or null when there is none
//   empty  true when the database answered but has no published trips at all
//          (then the static catalogue is the site's catalogue)
// No provider (or the database unreachable on the server) gives undefined, and
// the page asks the database itself.

import { createContext, useContext } from 'react';

const ServerTripContext = createContext(undefined);

export function ServerTripProvider({ value, children }) {
  return <ServerTripContext.Provider value={value}>{children}</ServerTripContext.Provider>;
}

export function useServerTrip() {
  return useContext(ServerTripContext);
}
