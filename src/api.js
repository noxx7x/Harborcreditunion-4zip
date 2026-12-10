async function request(url, options = {}) {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: options.body instanceof FormData ? undefined : { "Content-Type": "application/json" },
    ...options,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const authApi = {
  me: () => request("/api/auth/me"),

  login: ({ email, password, rememberMe = false }) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, rememberMe }),
    }),

  register: ({ name, email, password, inviteToken }) =>
    request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password, inviteToken }),
    }),

  customerLogin: ({ email, password }) =>
    request("/api/customer-auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  customerRegister: ({ name, email, password }) =>
    request("/api/customer-auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),

  logout: () =>
    request("/api/auth/logout", {
      method: "POST",
    }),

  changePassword: ({ currentPassword, newPassword }) =>
    request("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

export const usersApi = {
  list: () => request("/api/users"),

  invite: ({ name, email, role }) =>
    request("/api/users", {
      method: "POST",
      body: JSON.stringify({ name, email, role }),
    }),

  reinvite: (id) =>
    request(`/api/users/${encodeURIComponent(id)}/reinvite`, {
      method: "POST",
    }),

  resetPassword: (id) =>
    request(`/api/users/${encodeURIComponent(id)}/reset-password`, {
      method: "POST",
    }),

  updateRole: (id, role) =>
    request(`/api/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),

  remove: (id) =>
    request(`/api/users/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

export const cmsApi = {
  getBootstrap: () => request("/api/cms"),

  listPages: () => request("/api/pages"),

  recordPageView: (slug) =>
    request("/api/pages/view", {
      method: "POST",
      body: JSON.stringify({ slug }),
    }),

  createPage: (payload) =>
    request("/api/pages", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updatePage: (id, payload) =>
    request(`/api/pages/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deletePage: (id) =>
    request(`/api/pages/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  createNavigation: (payload) =>
    request("/api/navigation", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateNavigation: (id, payload) =>
    request(`/api/navigation/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  reorderNavigation: (orderedIds) =>
    request("/api/navigation/reorder", {
      method: "PUT",
      body: JSON.stringify({ orderedIds }),
    }),

  deleteNavigation: (id) =>
    request(`/api/navigation/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  updateSettings: (payload) =>
    request("/api/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  createActivity: (label, actor = "You") =>
    request("/api/activities", {
      method: "POST",
      body: JSON.stringify({ label, actor }),
    }),

  createDeployment: (name) =>
    request("/api/deployments", {
      method: "POST",
      body: JSON.stringify(name ? { name } : {}),
    }),

  getDeployment: (id) =>
    request(`/api/deployments/${encodeURIComponent(id)}`),

  restoreDeployment: (id) =>
    request(`/api/deployments/${encodeURIComponent(id)}/restore`, {
      method: "POST",
    }),

  listMedia: () => request("/api/media"),

  uploadMedia: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return request("/api/media", {
      method: "POST",
      body: formData,
    });
  },

  deleteMedia: (id) =>
    request(`/api/media/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};
