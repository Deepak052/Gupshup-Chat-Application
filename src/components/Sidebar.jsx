import { useContext } from "react";
import {
  MessageSquare,
  Star,
  MessageSquarePlus,
  Users,
  Settings,
} from "lucide-react";
import { AuthContext } from "../context/AuthContext";

const Sidebar = ({
  totalUnread = 0,
  isOnline = true,
  onChatsClick,
  onGroupsClick,
  onStarredClick,
  onNewChatClick,
  onProfileClick,
  onSettingsClick,
}) => {
  const { currentUser } = useContext(AuthContext);

  const avatar =
    currentUser?.avatar || "https://randomuser.me/api/portraits/lego/2.jpg";
  const displayName =
    `${currentUser?.firstName || ""} ${currentUser?.lastName || ""}`.trim() ||
    currentUser?.email ||
    "Profile";

  return (
    <div className="h-screen w-16 bg-[#1e1e1e] flex flex-col justify-between items-center py-4">
      <div className="flex flex-col items-center space-y-5">
        <div className="relative">
          <button
            type="button"
            title="All chats"
            onClick={onChatsClick}
            className="bg-gray-700 hover:bg-gray-600 rounded-full w-10 h-10 flex items-center justify-center transition"
          >
            <MessageSquare className="text-white w-5 h-5" />
          </button>
          {totalUnread > 0 && (
            <div className="absolute -top-1.5 -right-1.5 bg-green-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center preserve-color">
              {totalUnread > 99 ? "99+" : totalUnread}
            </div>
          )}
        </div>

        <button
          type="button"
          title="Groups"
          onClick={onGroupsClick}
          className="bg-gray-700 hover:bg-gray-600 rounded-full w-10 h-10 flex items-center justify-center transition"
        >
          <Users className="text-white w-5 h-5" />
        </button>

        <button
          type="button"
          title="Starred messages"
          onClick={onStarredClick}
          className="bg-gray-700 hover:bg-gray-600 rounded-full w-10 h-10 flex items-center justify-center transition"
        >
          <Star className="text-white w-5 h-5" />
        </button>

        <button
          type="button"
          title="New chat"
          onClick={onNewChatClick}
          className="bg-gray-700 hover:bg-gray-600 rounded-full w-10 h-10 flex items-center justify-center transition"
        >
          <MessageSquarePlus className="text-white w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-col items-center space-y-4">
        <button
          type="button"
          title="Settings"
          onClick={onSettingsClick}
          className="bg-gray-700 hover:bg-gray-600 rounded-full w-10 h-10 flex items-center justify-center transition"
        >
          <Settings className="text-white w-5 h-5" />
        </button>

        <button
          type="button"
          title={displayName}
          onClick={onProfileClick}
          className="relative"
        >
          <img
            src={avatar}
            alt={displayName}
            className="w-10 h-10 rounded-full border-2 border-gray-500 hover:border-green-500 object-cover transition"
          />
          {isOnline && (
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-green-500 border-2 border-[#1e1e1e] preserve-color" />
          )}
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
