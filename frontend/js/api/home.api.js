import { apiRequest } from "./client.js";

// Requests banners and work lists for the homepage in one response.
export function fetchHomeFeed() {
  return apiRequest("/home/feed");
}
