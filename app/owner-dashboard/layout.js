// Page title (private page: kept out of search engines) -- the page itself is a
// client component, which can't export metadata.
export const metadata = {
  title: "Owner Dashboard",
  robots: { index: false, follow: false },
};

export default function Layout({ children }) {
  return children;
}
