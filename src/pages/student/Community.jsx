import React, { useState } from 'react';
import { Users, Calendar, Trophy, Megaphone, MessageCircle, Heart, Send, Plus, Filter, Bookmark } from 'lucide-react';
import { useCommunity } from '../../context/CommunityContext';
import { useCommunityFeed } from '../../hooks/useCommunity';
import FeedSkeleton from '../../components/community/FeedSkeleton';
import PostCard from '../../components/community/PostCard';
import PostComposer from '../../components/community/PostComposer';
import FeedContainer from '../../components/community/FeedContainer';
import ClubDetail from '../../components/community/ClubDetail';
import ClubChat from '../../components/community/ClubChat';
import CreateClubDialog from '../../components/community/CreateClubDialog';
import CreateEventDialog from '../../components/community/CreateEventDialog';
import ClubPasswordDialog from '../../components/community/ClubPasswordDialog';
import StudyRoomWidget from '../../components/community/StudyRoomWidget';

const TABS = [
  { key: 'feed', label: 'Feed', icon: Megaphone },
  { key: 'clubs', label: 'Clubs', icon: Users },
  { key: 'events', label: 'Events', icon: Calendar },
  { key: 'chat', label: 'Chat', icon: MessageCircle },
  { key: 'bookmarks', label: 'Saved', icon: Bookmark },
];

const StudentCommunity = () => {
  const { activeSpace, setActiveSpace, clubs, events, loading: contextLoading, page, hasMore, fetchFeed, handleNewPost, handleNewPoll, handleReaction, handleAddComment, handleCreateEvent, handleRsvpEvent, isClubMember } = useCommunity();
  const communityCtx = useCommunity();
  const { posts, loading: feedLoading, hasMore: feedHasMore, loadMore } = useCommunityFeed();

  const [tab, setTab] = useState('feed');
  const [selectedClub, setSelectedClub] = useState(null);
  const [newPost, setNewPost] = useState('');
  const [showComposer, setShowComposer] = useState(false);
  const [showCreateClub, setShowCreateClub] = useState(false);
  const [clubToEdit, setClubToEdit] = useState(null);
  const [showCreateEvent, setShowCreateEvent] = useState(false);
  const [passwordDialogClub, setPasswordDialogClub] = useState(null);

  // Only clubs the user has explicitly joined are eligible for group chat.
  const joinedClubs = (clubs || []).filter((c) => isClubMember(c._id));

  const handleTabChange = (key) => {
    setActiveSpace(key);
    setTab(key);
  };

  const handleCreatePost = async (payload) => {
    try {
      // One composer serves both. It already offers a Poll tab and sends
      // `question`/`options` with it, so the page picks the endpoint by postType.
      // Rendering two composers side by side - one for posts, one for polls - is
      // what made the whole form appear twice.
      if (payload?.postType === 'poll') {
        await handleNewPoll(payload);
      } else {
        await handleNewPost(payload);
      }
      setShowComposer(false);
    } catch (e) {
      console.error('Failed to create post:', e);
    }
  };

  const handleReact = async (targetId, targetType, reactionType) => {
    return handleReaction(targetId, targetType, reactionType);
  };

  const handleAddCommentLocal = async (postId, body, parentId, extra = {}) => {
    // `extra` carries `media` and `forwardedFrom`. Dropping it here — which this
    // signature did — meant an attachment sent from the feed thread uploaded to
    // Cloudinary, returned a URL, and then went nowhere.
    return handleAddComment(postId, body, parentId, extra);
  };

  const handleBookmark = async (postId) => {
    try {
      await communityCtx.handleBookmark(postId);
      await setActiveSpace('bookmarks');
    } catch (e) {
      console.error('Failed to bookmark:', e);
    }
  };

  const handleDeletePost = async (postId) => {
    try {
      await communityCtx.handleDeletePost(postId);
      await setActiveSpace('feed');
    } catch (e) {
      console.error('Failed to delete post:', e);
    }
  };

  const handleCreateClub = async (payload) => {
    try {
      await communityCtx.handleCreateClub(payload);
      await setActiveSpace('clubs');
    } catch (e) {
      // Re-throw after logging. Swallowing this left the dialog with no way to
      // show a server error — a 409 "club name already exists" or a 422 from
      // Joi looked identical to a dead Create button.
      console.error('Failed to create club:', e?.response?.data || e.message);
      throw e;
    }
  };

  const handleUpdateClub = async (payload) => {
    try {
      await communityCtx.handleUpdateClub(clubToEdit?._id, payload);
      await setActiveSpace('clubs');
    } catch (e) {
      // Re-throw for the same reason as create: the dialog renders
      // `CLUB_NOT_CREATOR` (403) and `CLUB_NOT_FOUND` (404) inline, and both are
      // lost if the error stops here.
      console.error('Failed to update club:', e?.response?.data || e.message);
      throw e;
    }
  };

  const handleToggleClub = async (clubId) => {
    try {
      await communityCtx.handleToggleClub(clubId);
      await setActiveSpace('clubs');
    } catch (e) {
      const code = e?.response?.data?.code;
      if (code === 'CLUB_PASSWORD_REQUIRED' || code === 'CLUB_PASSWORD_INVALID') {
        const club = clubs.find((c) => c._id === clubId);
        setPasswordDialogClub(club || { _id: clubId, name: 'this club' });
      } else {
        console.error('Failed to toggle club:', e);
      }
    }
  };

  const handlePasswordSubmit = async (clubId, password) => {
    try {
      await communityCtx.handleToggleClub(clubId, password);
      setPasswordDialogClub(null);
      await setActiveSpace('clubs');
    } catch (e) {
      const code = e?.response?.data?.code;
      if (code === 'CLUB_PASSWORD_INVALID') {
        // Keep dialog open, error is shown in the dialog component
        throw e;
      }
      console.error('Failed to join club:', e);
      setPasswordDialogClub(null);
    }
  };

  const handleCreateRoom = async (roomData) => {
    return null;
  };

  const handleJoinRoom = async (roomData) => {
    return null;
  };

  const handleLeaveRoom = async () => {
    return null;
  };

  const activeTab = tab;

  return (
    <>
    <div className="space-y-6 max-w-6xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Community</h1>
            <p className="text-[13px] font-semibold text-slate-500">
              {activeSpace === 'feed' ? 'School campus feed' : activeSpace === 'clubs' ? 'Clubs & study rooms' : activeSpace === 'chat' ? 'Community chat' : 'Saved posts'}
            </p>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => handleTabChange(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold transition ${active ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              >
                <Icon className="h-3.5 w-3.5" />{t.label}
              </button>
            );
          })}
        </div>

        {activeSpace === 'feed' && (
          // A feed is read at reading width, not at container width: 1152px of card is
          // why each post looked oversized. 672px is the width a line of text stays
          // comfortable at, and it is the conventional single-column feed measure.
          <div className="mx-auto w-full max-w-3xl space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              {showComposer ? (
                // One composer, not two. It carries the post-type tabs and sends
                // `question`/`options` when Poll is chosen, so a second instance
                // for polls only duplicated the form on screen.
                <PostComposer
                  initialBody={newPost}
                  onSubmit={handleCreatePost}
                  onCancel={() => setShowComposer(false)}
                />
              ) : (
                <div className="flex gap-2">
                  <input
                    value={newPost}
                    onChange={(e) => setNewPost(e.target.value)}
                    placeholder="Share something with the community..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-[12.5px]"
                  />
                  <button
                    onClick={() => setShowComposer(true)}
                    className="rounded-xl bg-teal-600 px-3 py-2 text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <FeedContainer loading={feedLoading} hasMore={feedHasMore} onLoadMore={loadMore}>
              {(Array.isArray(posts) ? posts : []).map((post) => (
                <PostCard
                  key={post._id}
                  post={post}
                  onReact={handleReact}
                  onAddComment={handleAddCommentLocal}
                  onAcceptAnswer={async () => {}}
                  onDeleteComment={async () => {}}
                  onDeletePost={async () => {}}
                  onBookmark={handleBookmark}
                />
              ))}
              {feedLoading && <FeedSkeleton count={3} />}
            </FeedContainer>
          </div>
        )}

        {activeSpace === 'clubs' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-extrabold text-ink">Clubs</h2>
              <button
                onClick={() => setShowCreateClub(true)}
                className="rounded-xl bg-teal-600 px-3 py-2 text-[12px] font-bold text-white"
              >
                + Create Club
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {clubs.map((c) => (
              <ClubDetail
                key={c._id}
                club={c}
                onJoin={handleToggleClub}
                onLeave={handleToggleClub}
                onOpenChat={() => { setSelectedClub(c._id); setActiveSpace('chat'); setTab('chat'); }}
                onEdit={(target) => setClubToEdit(target)}
                currentUserId={communityCtx.user?._id}
              />
            ))}
            </div>
            {clubs.length === 0 && (
              <p className="text-[12px] text-slate-400 text-center py-8">No clubs yet. Create one to get started!</p>
            )}
          </div>
        )}

        {activeSpace === 'events' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-extrabold text-ink">Upcoming Events</h2>
              <button
                onClick={() => setShowCreateEvent(true)}
                className="rounded-xl bg-teal-600 px-3 py-2 text-[12px] font-bold text-white"
              >
                + Create Event
              </button>
            </div>
            <div className="space-y-3">
              {events.map((e) => (
                <div key={e._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-[13px] font-extrabold text-ink">{e.title}</h3>
                      <p className="text-[11px] text-slate-500 mt-1">{new Date(e.startAt).toLocaleString()}</p>
                      {e.location && <p className="text-[11px] text-slate-400 mt-0.5">{e.location}</p>}
                      {e.isVirtual && <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full mt-1 inline-block">Virtual</span>}
                    </div>
                    <button
                      onClick={() => handleRsvpEvent(e._id)}
                      className="rounded-lg bg-teal-50 px-3 py-1.5 text-[11px] font-bold text-teal-700 hover:bg-teal-100"
                    >
                      RSVP ({e.rsvpIds ? e.rsvpIds.length : 0})
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {events.length === 0 && (
              <p className="text-[12px] text-slate-400 text-center py-8">No upcoming events. Create one!</p>
            )}
          </div>
        )}

        {activeSpace === 'chat' && (
          <div className="space-y-4">
            {joinedClubs.length > 0 && !selectedClub && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-[13px] font-bold text-slate-700 mb-2">Select a club to chat:</p>
                <div className="flex flex-wrap gap-2">
                  {joinedClubs.map((c) => (
                    <button
                      key={c._id}
                      onClick={() => setSelectedClub(c._id)}
                      className="rounded-xl bg-slate-100 px-3 py-2 text-[12px] font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-700"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {selectedClub && (
              <>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedClub(null)}
                    className="text-[12px] font-bold text-teal-600 hover:underline"
                  >
                    Back to clubs
                  </button>
                  <span className="text-[12px] text-slate-500">
                    {joinedClubs.find(c => c._id === selectedClub)?.name || 'Club Chat'}
                  </span>
                </div>
                <ClubChat clubId={selectedClub} />
              </>
            )}
            {joinedClubs.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center">
                <p className="text-[13px] text-slate-700 mb-2">You haven't joined any clubs yet.</p>
                <p className="text-[11px] text-slate-500 mb-4">Browse the Clubs tab, join a club, then open its group chat here.</p>
                <button
                  onClick={() => { setTab('clubs'); setActiveSpace('clubs'); }}
                  className="rounded-xl bg-teal-600 px-4 py-2 text-[12px] font-bold text-white"
                >
                  Browse clubs
                </button>
              </div>
            )}
          </div>
        )}

        {activeSpace === 'bookmarks' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-[13px] text-slate-500">Saved posts and polls</p>
              <p className="text-[11px] text-slate-400 text-center py-4">Your bookmarked content will appear here</p>
            </div>
          </div>
        )}
      </div>
      <CreateClubDialog
        open={showCreateClub}
        onClose={() => setShowCreateClub(false)}
        onSubmit={handleCreateClub}
      />
      <CreateClubDialog
        open={!!clubToEdit}
        club={clubToEdit}
        onClose={() => setClubToEdit(null)}
        onSubmit={handleUpdateClub}
      />
      <CreateEventDialog open={showCreateEvent} onClose={() => setShowCreateEvent(false)} onSubmit={handleCreateEvent} />
      <ClubPasswordDialog
        open={!!passwordDialogClub}
        clubName={passwordDialogClub?.name || 'this club'}
        onSubmit={(password) => handlePasswordSubmit(passwordDialogClub?._id, password)}
        onClose={() => setPasswordDialogClub(null)}
      />
    </>
  );
};

export default StudentCommunity;