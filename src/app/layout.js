import './globals.css';

export const metadata = {
  title: 'Freshly — AI Grocery Delivery',
  description: 'A modern grocery storefront powered by an AI function-calling shopping assistant.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
