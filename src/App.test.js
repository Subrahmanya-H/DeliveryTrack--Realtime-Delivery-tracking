import { render, screen } from '@testing-library/react';
import App from './App';

test("renders the DeliveryTrack landing page", () => {
  render(<App />);
  expect(
    screen.getByRole("heading", {
      name: /Every delivery\. A clearer journey\./i,
    })
  ).toBeInTheDocument();
});
