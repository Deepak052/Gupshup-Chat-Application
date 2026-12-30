import {
  LogOut,
  Key,
  Bell,
  Lock,
  LayoutList,
  HelpCircle,
  Keyboard,
  ArrowLeft,
  Search,
} from "lucide-react";
import { useState, useEffect, useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import api from "../utils/api.js";

const SettingsPanel = ({ onClose, onOpenProfile }) => {
  const navigate = useNavigate();
  const { currentUser, setCurrentUser, refreshCurrentUser, theme, setTheme, logout } =
    useContext(AuthContext);
  const [search, setSearch] = useState("");
  const [activeView, setActiveView] = useState("main"); // main | account | privacy | notifications | shortcuts | help
  const [notifPrefs, setNotifPrefs] = useState({
    sound: true,
    desktop: true,
    previews: true,
  });
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (currentUser?.notificationPreferences) {
      setNotifPrefs({
        sound: currentUser.notificationPreferences.sound ?? true,
        desktop: currentUser.notificationPreferences.desktop ?? true,
        previews: currentUser.notificationPreferences.previews ?? true,
      });
    }
  }, [currentUser]);

  const showMsg = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 2200);
  };

  const handleUpdateSettings = async (updateData) => {
    try {
      const res = await api.put("/users/settings", updateData);
      if (res.data.success && res.data.data) {
        setCurrentUser(res.data.data);
      }
    } catch (err) {
      console.error("Failed to update settings", err);
      showMsg("Failed to save setting.");
    }
  };

  const handleThemeChange = async () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    await handleUpdateSettings({ theme: newTheme });
    showMsg(`Switched to ${newTheme} theme`);
  };

  const handleToggleNotif = async (key) => {
    const updated = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(updated);
    await handleUpdateSettings({ notificationPreferences: updated });
    showMsg("Notification preferences saved");
  };

  const handleUnblock = async (targetUserId) => {
    try {
      await api.post("/users/unblock", { targetUserId });
      await refreshCurrentUser();
      showMsg("User unblocked");
    } catch {
      showMsg("Failed to unblock user");
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const displayName =
    `${currentUser?.firstName || ""} ${currentUser?.lastName || ""}`.trim() ||
    currentUser?.email ||
    "User";
  const about =
    currentUser?.statusMessage || "Hey there! I am using Gupshup.";
  const avatar =
    currentUser?.avatar || "https://randomuser.me/api/portraits/lego/2.jpg";

  const options = [
    {
      key: "account",
      icon: <Key className="w-5 h-5" />,
      title: "Account",
      subtitle: "Email, status, account info",
      onClick: () => setActiveView("account"),
    },
    {
      key: "privacy",
      icon: <Lock className="w-5 h-5" />,
      title: "Privacy",
      subtitle: `Blocked contacts (${currentUser?.blockedUsers?.length || 0})`,
      onClick: () => setActiveView("privacy"),
    },
    {
      key: "theme",
      icon: <LayoutList className="w-5 h-5" />,
      title: `Theme: ${theme.charAt(0).toUpperCase() + theme.slice(1)}`,
      subtitle: "Toggle Light / Dark theme",
      onClick: handleThemeChange,
    },
    {
      key: "notifications",
      icon: <Bell className="w-5 h-5" />,
      title: "Notifications",
      subtitle: "Sound, desktop alerts, previews",
      onClick: () => setActiveView("notifications"),
    },
    {
      key: "shortcuts",
      icon: <Keyboard className="w-5 h-5" />,
      title: "Keyboard shortcuts",
      subtitle: "Quick actions",
      onClick: () => setActiveView("shortcuts"),
    },
    {
      key: "help",
      icon: <HelpCircle className="w-5 h-5" />,
      title: "Help",
      subtitle: "About Gupshup & support",
      onClick: () => setActiveView("help"),
    },
  ];

  const filteredOptions = options.filter(
    (opt) =>
      opt.title.toLowerCase().includes(search.toLowerCase()) ||
      opt.subtitle.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="w-full sm:w-[380px] max-w-full h-[100dvh] bg-[#111b21] text-white flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center p-4 border-b border-gray-700 flex-shrink-0">
        <button
          type="button"
          onClick={() => (activeView === "main" ? onClose() : setActiveView("main"))}
          className="mr-4 hover:text-green-400"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-lg font-semibold">
          {activeView === "main"
            ? "Settings"
            : activeView.charAt(0).toUpperCase() + activeView.slice(1)}
        </h2>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">

      {feedback && (
        <div className="mx-4 mt-3 px-3 py-2 text-xs rounded-md bg-green-600/20 border border-green-500/40 text-green-300">
          {feedback}
        </div>
      )}

      {activeView === "main" && (
        <>
          {/* Search Input */}
          <div className="flex items-center px-4 mt-4">
            <div className="flex items-center bg-[#1f2c33] w-full rounded-full px-3 py-1.5">
              <Search className="w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search settings"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-transparent text-sm text-white placeholder-gray-400 pl-2 w-full focus:outline-none"
              />
            </div>
          </div>

          {/* Profile Section */}
          <button
            type="button"
            onClick={() => onOpenProfile?.()}
            className="flex items-center px-4 py-4 space-x-4 border-b border-gray-700 hover:bg-[#1f2c33] text-left w-full mt-2"
          >
            <img
              src={avatar}
              alt="profile"
              className="w-12 h-12 rounded-full object-cover border border-gray-600"
            />
            <div className="min-w-0">
              <p className="font-medium text-sm truncate">{displayName}</p>
              <p className="text-xs text-gray-400 truncate">{about}</p>
            </div>
          </button>

          {/* Settings Options */}
          <div className="flex flex-col px-4 space-y-2 mt-4 text-sm pb-6">
            {filteredOptions.map((opt) => (
              <Option
                key={opt.key}
                icon={opt.icon}
                title={opt.title}
                subtitle={opt.subtitle}
                onClick={opt.onClick}
              />
            ))}

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center space-x-4 text-red-500 pt-4 mt-2 border-t border-gray-700 p-2 rounded-md hover:bg-red-500/10"
            >
              <LogOut className="w-5 h-5" />
              <span className="text-sm font-medium">Log out</span>
            </button>
          </div>
        </>
      )}

      {activeView === "account" && (
        <div className="p-4 space-y-3 text-sm">
          <div className="bg-[#1f2c33] rounded-lg p-3">
            <p className="text-xs text-gray-400">Name</p>
            <p className="mt-0.5">{displayName}</p>
          </div>
          <div className="bg-[#1f2c33] rounded-lg p-3">
            <p className="text-xs text-gray-400">Email</p>
            <p className="mt-0.5">{currentUser?.email || "—"}</p>
          </div>
          <div className="bg-[#1f2c33] rounded-lg p-3">
            <p className="text-xs text-gray-400">Account status</p>
            <p className="mt-0.5 text-green-400">
              {currentUser?.status || "Active"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenProfile?.()}
            className="w-full bg-green-600 hover:bg-green-700 py-2 rounded-md text-sm font-medium preserve-color"
          >
            Edit Profile
          </button>
        </div>
      )}

      {activeView === "privacy" && (
        <div className="p-4 space-y-3 text-sm">
          <h3 className="text-xs uppercase text-gray-400">Blocked Contacts</h3>
          {!currentUser?.blockedUsers?.length ? (
            <p className="text-gray-400 text-xs">You have not blocked anyone.</p>
          ) : (
            <div className="space-y-2">
              {currentUser.blockedUsers.map((u) => {
                const uId = u._id || u;
                const uName =
                  `${u.firstName || ""} ${u.lastName || ""}`.trim() ||
                  u.email ||
                  uId;
                return (
                  <div
                    key={uId}
                    className="flex items-center justify-between bg-[#1f2c33] p-2.5 rounded-lg"
                  >
                    <span className="truncate">{uName}</span>
                    <button
                      type="button"
                      onClick={() => handleUnblock(uId)}
                      className="text-xs text-green-400 hover:underline ml-2"
                    >
                      Unblock
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeView === "notifications" && (
        <div className="p-4 space-y-3 text-sm">
          {[
            { key: "sound", label: "Message sounds" },
            { key: "desktop", label: "Desktop notifications" },
            { key: "previews", label: "Show message previews" },
          ].map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => handleToggleNotif(key)}
              className="w-full flex items-center justify-between bg-[#1f2c33] p-3 rounded-lg"
            >
              <span>{label}</span>
              <div
                className={`w-10 h-5 rounded-full flex items-center px-0.5 transition-all ${
                  notifPrefs[key]
                    ? "bg-green-500 justify-end preserve-color"
                    : "bg-gray-600 justify-start"
                }`}
              >
                <div className="w-4 h-4 bg-white rounded-full" />
              </div>
            </button>
          ))}
        </div>
      )}

      {activeView === "shortcuts" && (
        <div className="p-4 space-y-2 text-sm">
          {[
            { action: "Send message", keys: "Enter" },
            { action: "Save profile field", keys: "Enter" },
            { action: "Submit OTP", keys: "Enter" },
          ].map((item) => (
            <div
              key={item.action}
              className="flex items-center justify-between bg-[#1f2c33] p-3 rounded-lg"
            >
              <span>{item.action}</span>
              <kbd className="text-xs bg-gray-700 px-2 py-0.5 rounded">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      )}

      {activeView === "help" && (
        <div className="p-4 space-y-3 text-sm text-gray-300">
          <div className="bg-[#1f2c33] p-4 rounded-lg space-y-2">
            <h3 className="font-semibold text-white">Gupshup Chat</h3>
            <p className="text-xs text-gray-400">
              Real-time messaging, group chats, file attachments, starred
              messages, and 1-to-1 WebRTC video calls.
            </p>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

const Option = ({ icon, title, subtitle, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-start space-x-4 cursor-pointer hover:bg-[#1f2c33] p-2.5 rounded-md text-left w-full"
  >
    <div className="mt-0.5 text-gray-300">{icon}</div>
    <div>
      <p className="text-white">{title}</p>
      <p className="text-xs text-gray-400">{subtitle}</p>
    </div>
  </button>
);

export default SettingsPanel;
