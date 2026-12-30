import { useState, useEffect, useContext } from "react";
import { ArrowLeft, Pencil, Save, X, Camera, Loader2 } from "lucide-react";
import api from "../utils/api.js";
import { AuthContext } from "../context/AuthContext";

const UserProfile = ({ onClose }) => {
  const { currentUser, setCurrentUser } = useContext(AuthContext);
  const [name, setName] = useState("");
  const [about, setAbout] = useState("");
  const [email, setEmail] = useState("");
  const [avatar, setAvatar] = useState(
    "https://randomuser.me/api/portraits/lego/2.jpg"
  );
  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditingAbout, setIsEditingAbout] = useState(false);
  const [tempName, setTempName] = useState("");
  const [tempAbout, setTempAbout] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    let active = true;
    const populateFromUser = (u) => {
      const fullName = `${u.firstName || ""} ${u.lastName || ""}`.trim();
      setName(fullName);
      setTempName(fullName);
      setAbout(u.statusMessage || "Hey there! I am using Gupshup.");
      setTempAbout(u.statusMessage || "Hey there! I am using Gupshup.");
      setEmail(u.email || "");
      if (u.avatar) setAvatar(u.avatar);
    };

    if (currentUser) {
      populateFromUser(currentUser);
      setLoading(false);
    }

    (async () => {
      try {
        const res = await api.get("/users/me");
        if (active && res.data.success && res.data.data) {
          populateFromUser(res.data.data);
          setCurrentUser(res.data.data);
        }
      } catch (err) {
        console.error("Failed to fetch user profile", err);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showMsg = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 2500);
  };

  const handleUpdateProfile = async (updateData) => {
    try {
      const res = await api.put("/users/profile", updateData);
      if (res.data.success) {
        setCurrentUser(res.data.data);
        showMsg("Profile updated!");
        return true;
      }
      return false;
    } catch (err) {
      console.error("Failed to update profile", err);
      showMsg(err.response?.data?.message || "Failed to update profile.");
      return false;
    }
  };

  const handleSaveName = async () => {
    const trimmed = tempName.trim();
    if (!trimmed) {
      showMsg("Name cannot be empty.");
      return;
    }
    const parts = trimmed.split(/\s+/);
    const firstName = parts[0];
    const lastName = parts.slice(1).join(" ");
    const success = await handleUpdateProfile({ firstName, lastName });
    if (success) {
      setName(trimmed);
      setIsEditingName(false);
    }
  };

  const handleSaveAbout = async () => {
    const success = await handleUpdateProfile({
      statusMessage: tempAbout.trim(),
    });
    if (success) {
      setAbout(tempAbout.trim());
      setIsEditingAbout(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await api.post("/upload", formData);
      if (res.data.success) {
        const newAvatarUrl = res.data.data.url;
        const success = await handleUpdateProfile({ avatar: newAvatarUrl });
        if (success) {
          setAvatar(newAvatarUrl);
        }
      }
    } catch (err) {
      console.error("Failed to upload avatar", err);
      showMsg("Failed to upload avatar.");
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  return (
    <div className="w-full sm:w-[380px] max-w-full h-[100dvh] bg-[#111b21] text-white flex flex-col overflow-hidden">
      <div className="flex items-center p-4 border-b border-gray-700 flex-shrink-0">
        <button type="button" onClick={onClose} className="mr-4 hover:text-green-400">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-lg font-semibold">Profile</h2>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto pb-8">

      {feedback && (
        <div className="mx-6 mt-4 px-3 py-2 text-xs rounded-md bg-green-600/20 border border-green-500/40 text-green-300">
          {feedback}
        </div>
      )}

      <div className="flex flex-col items-center mt-8 relative group w-28 h-28 mx-auto">
        {loading ? (
          <div className="w-28 h-28 rounded-full border-2 border-green-500 bg-gray-700 animate-pulse" />
        ) : (
          <>
            <img
              src={avatar}
              alt={name}
              className="w-28 h-28 rounded-full border-2 border-green-500 object-cover"
            />
            <label className="absolute inset-0 bg-black/60 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer preserve-color">
              {uploadingAvatar ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <>
                  <Camera className="w-6 h-6 mb-1" />
                  <span className="text-[10px] text-center leading-tight">
                    CHANGE
                    <br />
                    PHOTO
                  </span>
                </>
              )}
              <input
                type="file"
                className="hidden"
                accept="image/*"
                onChange={handleAvatarChange}
                disabled={uploadingAvatar}
              />
            </label>
          </>
        )}
      </div>

      {email && (
        <p className="text-center text-xs text-gray-400 mt-3">{email}</p>
      )}

      <div className="px-6 mt-8">
        <p className="text-xs text-green-400">Your name</p>
        <div className="flex justify-between items-center mt-1.5">
          {isEditingName ? (
            <div className="flex items-center w-full space-x-2">
              <input
                type="text"
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
                className="flex-1 bg-[#202c33] text-white text-sm px-3 py-1.5 rounded-md focus:outline-none focus:ring-1 focus:ring-green-500"
                autoFocus
              />
              <button type="button" onClick={handleSaveName}>
                <Save className="w-4 h-4 text-green-500" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setTempName(name);
                  setIsEditingName(false);
                }}
              >
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm">{name || "Unnamed User"}</p>
              <button type="button" onClick={() => setIsEditingName(true)}>
                <Pencil className="w-4 h-4 text-gray-400 hover:text-white" />
              </button>
            </>
          )}
        </div>
        <p className="text-xs text-gray-500 mt-1.5">
          This name will be visible to your Gupshup contacts.
        </p>
      </div>

      <div className="px-6 mt-8">
        <p className="text-xs text-green-400">About</p>
        <div className="flex justify-between items-center mt-1.5">
          {isEditingAbout ? (
            <div className="flex items-center w-full space-x-2">
              <input
                type="text"
                value={tempAbout}
                onChange={(e) => setTempAbout(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSaveAbout()}
                className="flex-1 bg-[#202c33] text-white text-sm px-3 py-1.5 rounded-md focus:outline-none focus:ring-1 focus:ring-green-500"
                autoFocus
              />
              <button type="button" onClick={handleSaveAbout}>
                <Save className="w-4 h-4 text-green-500" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setTempAbout(about);
                  setIsEditingAbout(false);
                }}
              >
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm">{about}</p>
              <button type="button" onClick={() => setIsEditingAbout(true)}>
                <Pencil className="w-4 h-4 text-gray-400 hover:text-white" />
              </button>
            </>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};

export default UserProfile;
