/**
 * @constitution-meta
 * @version: 1.0.0
 * @context: [frontend]
 * @principles: [Clarity Over Complexity, Data Reliability]
 * @standards: [WCAG AA accessibility, component documentation]
 * @last-updated: 2025-09-25
 */

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen text-center">
      <h1 className="text-3xl font-bold mb-2">Page not found</h1>
      <p className="text-gray-500">The page you are looking for does not exist.</p>
    </div>
  );
}
