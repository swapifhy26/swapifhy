export const API_URL =
    process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "production"
        ? "https://swapifhy-backend-iu0x.onrender.com"
        : "http://localhost:3001");

/**
 * Safely parses an API Response as JSON without throwing raw "Unexpected token '<'"
 * when a proxy, CDN, or restarting backend returns an HTML 404/502/503 page.
 */
export async function parseApiResponse<T = any>(res: Response): Promise<T> {
    const text = await res.text();
    if (!text) return {} as T;

    const trimmed = text.trimStart();
    if (trimmed.startsWith("<")) {
        throw new Error(
            res.status === 404
                ? "Endpoint still updating on server — please retry in a few seconds."
                : "Server is waking up or temporarily unreachable. Please try again in a moment."
        );
    }

    try {
        return JSON.parse(text) as T;
    } catch {
        throw new Error("Unexpected response from server. Please try again.");
    }
}
