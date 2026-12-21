# Import database models so application startup can register their tables.
from app.models.auth import AuthActionToken, RefreshToken, Role, User, UserRole
from app.models.base import Base, TimestampMixin
from app.models.chapters import Chapter, ChapterPage
from app.models.community import Comment, CommentReaction, UserFollow, WorkRating
from app.models.moderation import Report
from app.models.notifications import Notification
from app.models.platform import AuditLog
from app.models.ranking import WorkDailyStat
from app.models.reading import ChapterReadProgress, UserLibrary
from app.models.scans import ScanGroup, ScanGroupApplication, ScanMember, ScanRole
from app.models.works import Genre, Work, WorkGenre

__all__ = [
    "AuditLog",
    "AuthActionToken",
    "Base",
    "Chapter",
    "ChapterPage",
    "ChapterReadProgress",
    "Comment",
    "CommentReaction",
    "Genre",
    "Notification",
    "RefreshToken",
    "Report",
    "Role",
    "ScanGroup",
    "ScanGroupApplication",
    "ScanMember",
    "ScanRole",
    "TimestampMixin",
    "User",
    "UserFollow",
    "UserLibrary",
    "UserRole",
    "Work",
    "WorkDailyStat",
    "WorkGenre",
    "WorkRating",
]
