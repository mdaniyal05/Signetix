const mongoose = require("mongoose");
const ServiceFactory = require("../factories/serviceFactory.js");
const ExceptionHelper = require("../exception/ExceptionHelper.js");
const AuthorizationHelper = require("../exception/AuthorizationHelper.js");
const SignetixException = require("../exception/SignetixException.js");
const SignetixResultDto = require("../dtos/SignetixResultDto.js");
const ControllerConstants = require("../constants/controllerConstants.js");
const CommonUtils = require("../utilities/commonUtils.js");

class ChatController {
  constructor() {}

  initializeEmptyChat = async (request, response) => {
    try {
      const mainUser =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.mainUserPhoneNumber,
        });

      if (mainUser != null) {
        const ownershipCheck = AuthorizationHelper.enforceOwnership(
          request,
          mainUser._id,
          response,
          "You can only create chats as yourself."
        );
        if (ownershipCheck) return ownershipCheck;
      }

      const result = await this.createAndPostProcessChats(
        request.body.mainUserPhoneNumber,
        request.body.participants
      );

      if (result.exception)
        return response
          .status(result.exception.status)
          .json(result.exception.loadResult());

      response.json(result.data);
    } catch (exception) {
      const signetixException = new SignetixException(
        500,
        `Exception Occured: ${exception.message}`
      );

      return response
        .status(signetixException.status)
        .json(signetixException.loadResult());
    }
  };

  getChatByPhoneNumber = async (request, response) => {
    try {
      const phoneNumberValidation = await ExceptionHelper.validate(
        request.params.phoneNumber,
        400,
        `phoneNumber is not provided.`,
        response
      );

      if (phoneNumberValidation) return phoneNumberValidation;

      const userObject =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.params.phoneNumber,
        });

      const userValidation = await ExceptionHelper.validate(
        userObject,
        400,
        `User doesn't exist!.`,
        response
      );

      if (userValidation) return userValidation;

      const ownershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        userObject._id,
        response,
        "You can only view your own chats."
      );
      if (ownershipCheck) return ownershipCheck;

      const chatsQuery =
        ServiceFactory.getChatService.getDocumentsByCustomFiltersQuery({
          $and: [
            {
              $or: [
                { mainUserId: userObject._id.toString() },
                { participants: { $in: [userObject._id.toString()] } },
              ],
            },
            { deletedBy: { $ne: userObject._id } },
          ],
        });

      const chats = await chatsQuery
        .populate({
          path: "mainUserId participants",
          select: "phoneNumber name profilePicture",
        })
        .sort({ isPinned: -1, lastActivity: -1 }) // Sort by pinned status first, then by activity
        .lean();

      const userChats = await this.#getUserChats(chats);

      response.json(await this.#postProcessChats(userChats));
    } catch (exception) {
      const signetixException = new SignetixException(
        500,
        `Exception Occured: ${exception.message}`
      );

      return response
        .status(signetixException.status)
        .json(signetixException.loadResult());
    }
  };

  getChatHistoryById = async (request, response) => {
    try {
      const chatIdValidation = await ExceptionHelper.validate(
        request.params.chatId,
        400,
        `chatId is not provided.`,
        response
      );

      if (chatIdValidation) return chatIdValidation;

      // First check if chat exists and is not deleted
      const chat = await ServiceFactory.getChatService.getDocumentById(
        request.params.chatId
      );

      if (!chat) {
        return response.status(404).json({
          error: "Chat not found",
        });
      }

      const membershipCheck = AuthorizationHelper.enforceChatMembership(
        request,
        chat,
        response
      );
      if (membershipCheck) return membershipCheck;

      // Get non-deleted messages for this chat
      const retrievedChat =
        ServiceFactory.getMessageService.getDocumentsByCustomFiltersQuery({
          chatId: new mongoose.Types.ObjectId(request.params.chatId),
          isDeleted: false, // Only show non-deleted messages
        });

      const populatedChatData = await retrievedChat
        .populate({
          path: "senderId receiverIds", // Basic user info
          select: "name phoneNumber profilePicture",
        })
        .populate({
          path: "replyToId", // For reply functionality
          populate: {
            path: "senderId",
            select: "name phoneNumber profilePicture",
          },
          select: "content senderId", // Include content and sender of replied message
        })
        .sort({ createdAt: 1 }) // Sort by creation time
        .lean();

      // Attach each message's reactions.
      const reactions =
        await ServiceFactory.getReactionService.getDocumentsByCustomFilters({
          messageId: { $in: populatedChatData.map((message) => message._id) },
        });
      const reactionsByMessage = new Map();
      for (const reaction of reactions) {
        const key = reaction.messageId.toString();
        if (!reactionsByMessage.has(key)) reactionsByMessage.set(key, []);
        reactionsByMessage.get(key).push({
          _id: reaction._id,
          userId: reaction.userId,
          type: reaction.type,
        });
      }
      for (const message of populatedChatData) {
        message.reactions = reactionsByMessage.get(message._id.toString()) ?? [];
      }

      // Get pinned messages for this chat
      const pinnedMessages =
        await ServiceFactory.getMessageService.getDocumentsByCustomFilters({
          chatId: new mongoose.Types.ObjectId(request.params.chatId),
          isPinned: true,
          isDeleted: false,
        });

      // Count unread messages if a user is specified
      let unreadCount = 0;

      if (request.query.userPhoneNumber) {
        // First get the user
        const user =
          await ServiceFactory.getUserService.getDocumentByCustomFilters({
            phoneNumber: request.query.userPhoneNumber,
          });

        if (user) {
          unreadCount =
            await ServiceFactory.getMessageService.getUnreadMessageCount(
              request.params.chatId,
              user._id.toString()
            );
        }
      }

      response.json({
        messages: populatedChatData,
        totalNumberOfMessages: populatedChatData.length,
        pinnedMessages: pinnedMessages || [],
        unreadCount: unreadCount,
      });
    } catch (exception) {
      const signetixException = new SignetixException(
        500,
        `Exception Occured: ${exception.message}`
      );

      return response
        .status(signetixException.status)
        .json(signetixException.loadResult());
    }
  };

  async getAllChats() {
    try {
      const chatsQuery = ServiceFactory.getChatService.getDocumentsQuery();
      return await chatsQuery
        .populate({
          path: "mainUserId participants",
          select: "phoneNumber profilePicture",
        })
        .lean();
    } catch (exception) {
      return new SignetixException(
        500,
        `Exception Occured: ${exception.message}`
      );
    }
  }
  // Delete entire chat
  softDeleteChat = async (request, response) => {
    var mongooseSession = null;

    try {
      mongooseSession =
        await ServiceFactory.getMongooseService.getMongooseSession();

      await ServiceFactory.getMongooseService.startMongooseTransaction(
        mongooseSession
      );

      const userPhoneNumberValidation = await ExceptionHelper.validate(
        request.body.userPhoneNumber,
        400,
        `userPhoneNumber is required!`,
        response
      );

      if (userPhoneNumberValidation) return userPhoneNumberValidation;

      const chatIdValidation = await ExceptionHelper.validate(
        request.body.chatId,
        400,
        `chatId is not provided!`,
        response
      );

      if (chatIdValidation) return chatIdValidation;

      // Get user by phone number
      const user =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.userPhoneNumber,
        });

      const userValidation = await ExceptionHelper.validate(
        user,
        400,
        `userPhoneNumber doesn't exist in the user table!`,
        response
      );

      if (userValidation) return userValidation;

      // Get chat with proper ID
      const chat = await ServiceFactory.getChatService.getDocumentById(
        request.body.chatId
      );

      const chatValidation = await ExceptionHelper.validate(
        chat,
        400,
        `Chat doesn't exist!`,
        response
      );

      if (chatValidation) return chatValidation;

      // Check if user is part of this chat
      const isUserPartOfChat =
        chat.mainUserId.toString() === user._id.toString() ||
        chat.participants.some((p) => p.toString() === user._id.toString());

      if (!isUserPartOfChat) {
        return response.status(403).json({
          error: "User is not part of this chat",
        });
      }

      const deleteOwnershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        user._id,
        response,
        "You can only modify your own chats."
      );
      if (deleteOwnershipCheck) return deleteOwnershipCheck;

      // Soft delete the chat
      const updatedChat = await ServiceFactory.getChatService.softDeleteChat(
        chat._id.toString(),
        user._id.toString(),
        mongooseSession
      );

      await ServiceFactory.getMongooseService.commitMongooseTransaction(
        mongooseSession
      );

      return response.json(updatedChat);
    } catch (exception) {
      await ServiceFactory.getMongooseService.abandonMongooseTransaction(
        mongooseSession
      );

      return response.status(500).json({ error: exception.message });
    }
  };
  // Pin a chat
  pinChat = async (request, response) => {
    var mongooseSession = null;

    try {
      mongooseSession =
        await ServiceFactory.getMongooseService.getMongooseSession();
      await ServiceFactory.getMongooseService.startMongooseTransaction(
        mongooseSession
      );

      const userPhoneNumberValidation = await ExceptionHelper.validate(
        request.body.userPhoneNumber,
        400,
        `userPhoneNumber is required!`,
        response
      );

      if (userPhoneNumberValidation) return userPhoneNumberValidation;
      const chatIdValidation = await ExceptionHelper.validate(
        request.body.chatId,
        400,
        `chatId is not provided!`,
        response
      );

      if (chatIdValidation) return chatIdValidation;

      const isPinnedValidation = await ExceptionHelper.validate(
        request.body.isPinned,
        400,
        `isPinned (boolean) is required!`,
        response
      );

      if (isPinnedValidation) return isPinnedValidation;
      // Get user
      const user =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.userPhoneNumber,
        });

      const userValidation = await ExceptionHelper.validate(
        user,
        400,
        `userPhoneNumber doesn't exist in the user table!`,
        response
      );

      if (userValidation) return userValidation;
      // Get chat
      const chat = await ServiceFactory.getChatService.getDocumentById(
        request.body.chatId
      );

      const chatValidation = await ExceptionHelper.validate(
        chat,
        400,
        `Chat doesn't exist!`,
        response
      );

      if (chatValidation) return chatValidation;
      // Check if user is part of this chat
      const isUserPartOfChat =
        chat.mainUserId.toString() === user._id.toString() ||
        chat.participants.some((p) => p.toString() === user._id.toString());

      if (!isUserPartOfChat) {
        return response.status(403).json({
          error: "User is not part of this chat",
        });
      }

      const pinOwnershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        user._id,
        response,
        "You can only modify your own chats."
      );
      if (pinOwnershipCheck) return pinOwnershipCheck;

      // Update pin status
      const updatedChat = await ServiceFactory.getChatService.toggleChatPin(
        chat._id.toString(),
        user._id.toString(),
        request.body.isPinned,
        mongooseSession
      );

      await ServiceFactory.getMongooseService.commitMongooseTransaction(
        mongooseSession
      );

      return response.json({
        message: request.body.isPinned
          ? "Chat pinned successfully"
          : "Chat unpinned successfully",
        chat: updatedChat,
      });
    } catch (exception) {
      await ServiceFactory.getMongooseService.abandonMongooseTransaction(
        mongooseSession
      );

      return response.status(500).json({ error: exception.message });
    }
  };

  // Archive a chat
  archiveChat = async (request, response) => {
    var mongooseSession = null;

    try {
      mongooseSession =
        await ServiceFactory.getMongooseService.getMongooseSession();
      await ServiceFactory.getMongooseService.startMongooseTransaction(
        mongooseSession
      );

      const userPhoneNumberValidation = await ExceptionHelper.validate(
        request.body.userPhoneNumber,
        400,
        `userPhoneNumber is required!`,
        response
      );

      if (userPhoneNumberValidation) return userPhoneNumberValidation;

      const chatIdValidation = await ExceptionHelper.validate(
        request.body.chatId,
        400,
        `chatId is not provided!`,
        response
      );

      if (chatIdValidation) return chatIdValidation;

      const isArchivedValidation = await ExceptionHelper.validate(
        request.body.isArchived,
        400,
        `isArchived (boolean) is required!`,
        response
      );

      if (isArchivedValidation) return isArchivedValidation;
      // Get user
      const user =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.userPhoneNumber,
        });

      const userValidation = await ExceptionHelper.validate(
        user,
        400,
        `userPhoneNumber doesn't exist in the user table!`,
        response
      );

      if (userValidation) return userValidation;
      // Get chat
      const chat = await ServiceFactory.getChatService.getDocumentById(
        request.body.chatId
      );

      const chatValidation = await ExceptionHelper.validate(
        chat,
        400,
        `Chat doesn't exist!`,
        response
      );

      if (chatValidation) return chatValidation;
      // Check if user is part of this chat
      const isUserPartOfChat =
        chat.mainUserId.toString() === user._id.toString() ||
        chat.participants.some((p) => p.toString() === user._id.toString());

      if (!isUserPartOfChat) {
        return response.status(403).json({
          error: "User is not part of this chat",
        });
      }

      const archiveOwnershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        user._id,
        response,
        "You can only modify your own chats."
      );
      if (archiveOwnershipCheck) return archiveOwnershipCheck;

      // Update archive status
      const updatedChat = await ServiceFactory.getChatService.toggleArchive(
        chat._id.toString(),
        user._id.toString(),
        request.body.isArchived,
        mongooseSession
      );

      await ServiceFactory.getMongooseService.commitMongooseTransaction(
        mongooseSession
      );

      return response.json({
        message: request.body.isArchived
          ? "Chat archived successfully"
          : "Chat unarchived successfully",
        chat: updatedChat,
      });
    } catch (exception) {
      await ServiceFactory.getMongooseService.abandonMongooseTransaction(
        mongooseSession
      );

      const signetixException = new SignetixException(
        500,
        `Exception Occured: ${exception.message}`
      );

      return response
        .status(signetixException.status)
        .json(signetixException.loadResult());
    }
  };

  async #getUserChats(chats) {
    const chatObjects = [];
    const ZERO_INDEX = 0;

    for (const chat of chats) {
      if (await this.#isChatInvalid(chat)) {
        continue;
      }

      const messages =
        await ServiceFactory.getMessageService.getDocumentsByCustomFiltersAndSortByCreatedAt(
          {
            chatId: chat._id.toString(),
            isDeleted: false, // Only count non-deleted messages
          }
        );

      chat.lastMessage =
        messages == null || messages.length == ZERO_INDEX
          ? "Chat is Empty - No last Message available!"
          : messages[ZERO_INDEX].content;

      chat.totalNumberOfMessagesInChat = messages == null ? 0 : messages.length;
      // Add unread count
      const unreadCount =
        messages?.filter(
          (msg) =>
            !msg.isRead &&
            msg.senderId.toString() !== chat.mainUserId._id.toString()
        ).length || 0;

      chat.unreadCount = unreadCount;

      chatObjects.push(chat);
    }
    return chatObjects;
  }

  async #postProcessChats(chats) {
    chats.forEach((chat) => {
      const participantChatIds = chat.participants.map((p) => p._id.toString());
      const mainUserId = chat.mainUserId._id.toString();

      if (!participantChatIds.includes(mainUserId)) {
        chat.participants.push(chat.mainUserId);
      }
    });

    return chats;
  }

  async createAndPostProcessChats(mainUserPhoneNumber, participants) {
    var mongooseSession =
      await ServiceFactory.getMongooseService.getMongooseSession();

    await ServiceFactory.getMongooseService.startMongooseTransaction(
      mongooseSession
    );

    const mainUserPhoneNumberValidation = await ExceptionHelper.validate(
      mainUserPhoneNumber,
      400,
      `mainUserPhoneNumber is not provided.`
    );

    if (mainUserPhoneNumberValidation)
      return new SignetixResultDto(null, mainUserPhoneNumberValidation);

    const participantsValidation = await ExceptionHelper.validate(
      participants,
      400,
      `participants array not provided. Please add the participants that will be participate in a chat - participants : [+905232314, +9023132145]`
    );

    if (participantsValidation)
      return new SignetixResultDto(null, participantsValidation);

    const mainUserPhoneNumberUserObject =
      await ServiceFactory.getUserService.getDocumentByCustomFilters({
        phoneNumber: mainUserPhoneNumber,
      });

    const mainUserObjectValidation = await ExceptionHelper.validate(
      mainUserPhoneNumberUserObject,
      400,
      `mainUserPhoneNumber doesnt Exist in the user table!`
    );

    if (mainUserObjectValidation)
      return new SignetixResultDto(null, mainUserObjectValidation);

    //participants validation
    const particpantsUserObjects =
      await ServiceFactory.getUserService.getDocumentsByCustomFilters({
        phoneNumber: { $in: participants },
      });

    if (particpantsUserObjects.length != participants.length) {
      return new SignetixResultDto(
        null,
        new SignetixException(
          400,
          `Not all phoneNumbers are registered to the User table - can't create a chat`
        )
      );
    }

    //check if a chat exists
    const participantsIdMap = particpantsUserObjects.map((participant) =>
      participant._id.toString()
    );

    const existingChat =
      await ServiceFactory.getChatService.findChatByMemberIds([
        mainUserPhoneNumberUserObject._id.toString(),
        ...participantsIdMap,
      ]);

    if (existingChat) {
      await ServiceFactory.getMongooseService.commitMongooseTransaction(
        mongooseSession
      );

      return new SignetixResultDto([existingChat], null);
    }

    try {
      const chat = await ServiceFactory.getChatService.saveDocument(
        {
          mainUserId: mainUserPhoneNumberUserObject._id.toString(),
          participants: participantsIdMap,
          lastActivity: new Date(),
        },
        mongooseSession
      );

      const preprocessedChats = await this.#postProcessChats(chat);

      await ServiceFactory.getMongooseService.commitMongooseTransaction(
        mongooseSession
      );

      return new SignetixResultDto(preprocessedChats, null);
    } catch (exception) {
      await ServiceFactory.getMongooseService.abandonMongooseTransaction(
        mongooseSession
      );

      return new SignetixResultDto(
        null,
        new SignetixException(400, `Database Exception: ${exception}`)
      );
    }
  }

  //Helper Methods
  async filterChat(cachedChats, phoneNumbers) {
    var chat = null;
    for (var i = 0; i < cachedChats.length; i++) {
      const chatPhoneNumbers = [
        ...cachedChats[i].participants,
        cachedChats[i].mainUserId,
      ];
      chatPhoneNumbers.sort((a, b) =>
        a.phoneNumber.localeCompare(b.phoneNumber)
      );

      phoneNumbers.sort();
      const perfectMatch =
        phoneNumbers.length == chatPhoneNumbers.length &&
        phoneNumbers.every(
          (value, index) => value == chatPhoneNumbers[index].phoneNumber
        );

      if (perfectMatch) {
        chat = cachedChats[i];
        break;
      }
    }
    return chat;
  }

  async filterChatById(cachedChats, chatId) {
    var chat = null;

    for (var i = 0; i < cachedChats.length; i++) {
      if (cachedChats[i]._id.toString() == chatId) {
        return cachedChats[i];
      }
    }
    return chat;
  }

  async #getExistingChats(mainUserPhoneNumberId, participantsIdMap) {
    return await ServiceFactory.getChatService.getDocumentsByCustomFilters({
      mainUserId: mainUserPhoneNumberId,
      participants: {
        $all: participantsIdMap,
        $size: participantsIdMap.length,
      },
    });
  }

  async #isChatInvalid(chat) {
    if (
      chat == null ||
      chat == undefined ||
      chat.mainUserId == null ||
      chat.mainUserId == undefined ||
      chat.participants == null ||
      chat.participants == undefined
    ) {
      return true;
    }

    return false;
  }

  async updateChat(chatData) {
    var mongooseSession = null;

    try {
      mongooseSession =
        await ServiceFactory.getMongooseService.getMongooseSession();

      await ServiceFactory.getMongooseService.startMongooseTransaction(
        mongooseSession
      );

      if (
        (await CommonUtils.isValueNull(chatData)) ||
        (await CommonUtils.isValueNull(chatData._id))
      ) {
        LoggerFactory.getApplicationLogger.error(
          `Chat data or chatId is null!`
        );

        return new SignetixResultDto(null);
      }
      // Update chat
      const updatedChat = await ServiceFactory.getChatService.updateDocument(
        chatData._id,
        {
          pinnedBy: chatData.pinnedBy,
          archivedBy: chatData.archivedBy,
          deletedBy: chatData.deletedBy,
        },
        mongooseSession
      );

      await ServiceFactory.getMongooseService.commitMongooseTransaction(
        mongooseSession
      );

      return new SignetixResultDto(updatedChat);
    } catch (exception) {
      await ServiceFactory.getMongooseService.abandonMongooseTransaction(
        mongooseSession
      );

      const signetixException = new SignetixException(
        500,
        `Exception Occured: ${exception.message}`
      );

      return new SignetixResultDto(null, signetixException);
    }
  }
}

module.exports = ChatController;
