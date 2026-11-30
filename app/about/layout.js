// Page title -- the page itself is a
// client component, which can't export metadata.
export const metadata = {
  title: "About Us",
  description: "How SportBook helps players in Lahore find and book indoor sports grounds.",
};

export default function Layout({ children }) {
  return children;
}
