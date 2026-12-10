import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ForgotPassword from "./ForgotPassword";
import ResetPassword from "./ResetPassword";

const originalFetch = global.fetch;

afterEach(() => {
  if (originalFetch) {
    global.fetch = originalFetch;
  } else {
    delete global.fetch;
  }
});

test("forgot password submits an email and shows the generic confirmation", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 202,
    json: () =>
      Promise.resolve({
        message: "If an account exists for that email, a reset link will be sent.",
      }),
  });

  render(
    <MemoryRouter>
      <ForgotPassword />
    </MemoryRouter>
  );
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "customer@example.test" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

  expect(
    await screen.findByRole("status")
  ).toHaveTextContent("If an account exists for that email");
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
    email: "customer@example.test",
  });
});

test("reset password submits the one-time token and matching new password", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: () =>
      Promise.resolve({ message: "Password updated. You can now sign in." }),
  });

  render(
    <MemoryRouter initialEntries={["/reset-password?token=abc123"]}>
      <ResetPassword />
    </MemoryRouter>
  );
  fireEvent.change(screen.getByLabelText("New password"), {
    target: { value: "StrongPassword123" },
  });
  fireEvent.change(screen.getByLabelText("Confirm password"), {
    target: { value: "StrongPassword123" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Update password" }));

  expect(await screen.findByRole("status")).toHaveTextContent("Password updated");
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
    token: "abc123",
    password: "StrongPassword123",
  });
});
