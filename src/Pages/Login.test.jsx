import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Login from "./Login";

const originalClientId = process.env.REACT_APP_GOOGLE_CLIENT_ID;
const originalFetch = global.fetch;
let googleCredentialCallback;

afterEach(() => {
  global.fetch = originalFetch;
  delete window.google;
  localStorage.clear();
  sessionStorage.clear();
  if (originalClientId === undefined) {
    delete process.env.REACT_APP_GOOGLE_CLIENT_ID;
  } else {
    process.env.REACT_APP_GOOGLE_CLIENT_ID = originalClientId;
  }
});

test("sends the selected Google role and redirects a new Agent to its dashboard", async () => {
  process.env.REACT_APP_GOOGLE_CLIENT_ID = "test-google-client-id";
  window.google = {
    accounts: {
      id: {
        initialize: jest.fn(({ callback }) => {
          googleCredentialCallback = callback;
        }),
        renderButton: jest.fn(),
      },
    },
  };
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      token: "test-token",
      user: { role: "Agent" },
    }),
  });

  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/agent/dashboard" element={<p>Agent dashboard</p>} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() =>
    expect(window.google.accounts.id.initialize).toHaveBeenCalled()
  );
  fireEvent.click(screen.getByRole("radio", { name: "Agent" }));

  await act(async () => {
    await googleCredentialCallback({ credential: "signed-google-token" });
  });

  expect(global.fetch).toHaveBeenCalledWith(
    "http://localhost:5000/api/auth/google",
    expect.objectContaining({
      body: JSON.stringify({
        credential: "signed-google-token",
        requestedRole: "Agent",
      }),
    })
  );
  expect(await screen.findByText("Agent dashboard")).toBeInTheDocument();
});
