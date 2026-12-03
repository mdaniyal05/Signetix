const SignetixException = require("./SignetixException.js");

class AuthorizationHelper {
  static enforceOwnership(request, resourceUserId, response, message = null) {
    const authUserId = request.authUserId;

    if (
      authUserId == null ||
      resourceUserId == null ||
      authUserId.toString() !== resourceUserId.toString()
    ) {
      const forbidden = new SignetixException(
        403,
        message ?? "You are not allowed to act on behalf of another user."
      );
      return response.status(forbidden.status).json(forbidden.loadResult());
    }

    return null;
  }

  static enforceChatMembership(request, chat, response, message = null) {
    const authUserId = request.authUserId;
    const isMember =
      authUserId != null &&
      chat != null &&
      (chat.mainUserId?.toString() === authUserId ||
        (chat.participants ?? []).some(
          (participant) => participant.toString() === authUserId
        ));

    if (!isMember) {
      const forbidden = new SignetixException(
        403,
        message ?? "You are not a member of this chat."
      );
      return response.status(forbidden.status).json(forbidden.loadResult());
    }

    return null;
  }
}

module.exports = AuthorizationHelper;
