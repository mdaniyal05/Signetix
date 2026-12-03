const mongoose = require("mongoose");
const ServiceFactory = require("../factories/serviceFactory.js");
const ExceptionHelper = require("../exception/ExceptionHelper.js");
const AuthorizationHelper = require("../exception/AuthorizationHelper.js");
const TimeUtils = require("../utilities/timeUtils.js");
const CommonUtils = require("../utilities/commonUtils.js");
const ControllerConstants = require("../constants/controllerConstants.js");
const LoggerFactory = require("../factories/loggerFactory.js");
const SignetixResultDto = require("../dtos/SignetixResultDto.js");
const SignetixException = require("../exception/SignetixException.js");
const NotificationController = require("./NotificationController.js");

class MessageController {
  constructor() {}

  postMessage = async (request, response) => {
    try {
      //request validations
      const mainUserPhoneNumberValidation = await ExceptionHelper.validate(
        request.body.mainUserPhoneNumber,
        400,
        `mainUserPhoneNumber is required!`,
        response
      );

      if (mainUserPhoneNumberValidation) return mainUserPhoneNumberValidation;

      const targetUserPhoneNumbersValidation = await ExceptionHelper.validate(
        request.body.targetUserPhoneNumbers,
        400,
        `targetUserPhoneNumbers is required! - it's an array [+902313124, +9014214125]`,
        response
      );

      if (targetUserPhoneNumbersValidation)
        return targetUserPhoneNumbersValidation;

      if (!request.body.message && !request.body.mediaUrl) {
        const messageValidation = await ExceptionHelper.validate(
          null,
          400,
          `message content or a mediaUrl is required!`,
          response
        );
        if (messageValidation) return messageValidation;
      }

      //database validations
      const mainUser =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.mainUserPhoneNumber,
        });

      const mainUserObjectValidation = await ExceptionHelper.validate(
        mainUser,
        400,
        `mainUserPhoneNumber doesnt Exist in the user table!`,
        response
      );

      if (mainUserObjectValidation) return mainUserObjectValidation;

      const ownershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        mainUser._id,
        response,
        "You can only send messages as yourself."
      );
      if (ownershipCheck) return ownershipCheck;

      const targetUsers =
        await ServiceFactory.getUserService.getDocumentsByCustomFilters({
          phoneNumber: { $in: request.body.targetUserPhoneNumbers },
        });

      if (targetUsers.length != request.body.targetUserPhoneNumbers.length) {
        const signetixException = new SignetixException(
          400,
          `Not all phoneNumbers are registered to the User table!`
        );

        return response
          .status(signetixException.status)
          .json(signetixException.loadResult());
      }

      const targetUserIds = targetUsers.map((user) => user._id.toString());
      const mainUserId = mainUser._id.toString();

      const senderBlocked = (mainUser.blockedUsers ?? []).map((id) =>
        id.toString()
      );
      const blockedPair =
        targetUserIds.some((id) => senderBlocked.includes(id)) ||
        targetUsers.some((user) =>
          (user.blockedUsers ?? []).some((id) => id.toString() === mainUserId)
        );
      if (blockedPair) {
        return response
          .status(403)
          .json({ error: "Messaging is unavailable with a blocked user." });
      }

      let chatId;

      if (request.body.chatId) {
        const openChat = await ServiceFactory.getChatService.getDocumentById(
          request.body.chatId
        );

        if (!openChat) {
          return response.status(404).json({ error: "Chat not found" });
        }

        const isSenderInChat =
          openChat.mainUserId.toString() === mainUserId ||
          openChat.participants.some((p) => p.toString() === mainUserId);

        if (!isSenderInChat) {
          return response
            .status(403)
            .json({ error: "User is not part of this chat" });
        }

        chatId = openChat._id.toString();
        await ServiceFactory.getChatService.updateChatActivity(chatId);
      } else {
        const existingChat =
          await ServiceFactory.getChatService.findChatByMemberIds([
            mainUserId,
            ...targetUserIds,
          ]);

        if (existingChat) {
          chatId = existingChat._id.toString();
          await ServiceFactory.getChatService.updateChatActivity(chatId);
        } else {
          const newChat = await ServiceFactory.getChatService.saveDocument({
            mainUserId: mainUserId,
            participants: targetUserIds,
            lastActivity: new Date(),
          });

          chatId = Array.isArray(newChat)
            ? newChat[0]._id.toString()
            : newChat._id.toString();
        }
      }

      // Create message object
      const messageData = {
        senderId: mainUserId,
        receiverIds: targetUserIds,
        chatId: chatId,
        content: request.body.message ?? "",
        mediaUrl: request.body.mediaUrl,
        mediaType: request.body.mediaType,
      };

      // Add reply reference if this is a reply
      if (request.body.replyToId) {
        try {
          const replyToMessage =
            await ServiceFactory.getMessageService.getDocumentById(
              request.body.replyToId
            );

          if (!replyToMessage) {
            return response.status(400).json({
              error: "The message you're replying to doesn't exist",
            });
          }

          // Verify that the reply message belongs to the same chat
          if (replyToMessage.chatId.toString() !== chatId) {
            return response.status(400).json({
              error: "Cannot reply to a message from a different chat",
            });
          }

          messageData.replyToId = request.body.replyToId;
        } catch (error) {
          return response.status(400).json({
            error: `Error finding message to reply to: ${error.message}`,
          });
        }
      }

      const message =
        await ServiceFactory.getMessageService.saveDocument(messageData);

      const savedMessage = Array.isArray(message) ? message[0] : message;

      // Fire-and-forget push to the recipients.
      NotificationController.sendToUserIds(targetUserIds, {
        title: mainUser.name,
        body: savedMessage.content || "Sent an attachment",
        chatId,
      });

      return response.json(savedMessage);
    } catch (exception) {
      LoggerFactory.getApplicationLogger.error(
        `Exception in postMessage: ${exception.message}`
      );

      LoggerFactory.getApplicationLogger.error(
        `Stack trace: ${exception.stack}`
      );

      return response.status(500).json({
        error: exception.message,
        details: "An unexpected error occurred while processing the message",
      });
    }
  };

  deleteMessage = async (request, response) => {
    try {
      //request validations
      const senderPhoneNumberValidation = await ExceptionHelper.validate(
        request.body.senderPhoneNumber,
        400,
        `senderPhoneNumber is required!`,
        response
      );

      if (senderPhoneNumberValidation) return senderPhoneNumberValidation;

      const messageIdValidation = await ExceptionHelper.validate(
        request.body.messageId,
        400,
        `messageId is not provided!`,
        response
      );

      if (messageIdValidation) return messageIdValidation;

      //database validations
      const senderPhoneNumberUserObject =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.senderPhoneNumber,
        });

      const senderUserObjectValidation = await ExceptionHelper.validate(
        senderPhoneNumberUserObject,
        400,
        `senderPhoneNumber doesnt Exist in the user table!`,
        response
      );

      if (senderUserObjectValidation) return senderUserObjectValidation;

      const deleteOwnershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        senderPhoneNumberUserObject._id,
        response,
        "You can only delete your own messages."
      );
      if (deleteOwnershipCheck) return deleteOwnershipCheck;

      const messageToDelete =
        await ServiceFactory.getMessageService.getDocumentByCustomFilters({
          _id: request.body.messageId,
          senderId: senderPhoneNumberUserObject._id.toString(),
        });

      const messageToDeleteValidation = await ExceptionHelper.validate(
        messageToDelete,
        400,
        `Message Doesn't Belong to the user!!`,
        response
      );

      if (messageToDeleteValidation) return messageToDeleteValidation;

      const createdDateTimeInSeconds = TimeUtils.getTimeInSeconds(
        messageToDelete.createdAt.getTime()
      );

      const canMessageBeDeleted =
        TimeUtils.isTimeDifferenceLessThanElapsedLimit(
          ControllerConstants.MESSAGE_TIME_ELAPSED_LIMIT_FOR_DELETION,
          createdDateTimeInSeconds
        );

      const finalResponse = canMessageBeDeleted
        ? { message: `Message Deleted: ${messageToDelete}` }
        : { message: "Message Can't be deleted - it's too old" };
      finalResponse
        ? await ServiceFactory.getMessageService.deleteDocument({
            _id: messageToDelete._id.toString(),
          })
        : null;

      return response.json(finalResponse);
    } catch (exception) {
      return response.status(500).json({ error: exception.message });
    }
  };

  // Improved soft delete message method
  async softDeleteMessages(messageObject) {
    var mongooseSession = null;

    try {
      mongooseSession =
        await ServiceFactory.getMongooseService.getMongooseSession();

      await ServiceFactory.getMongooseService.startMongooseTransaction(
        mongooseSession
      );

      //Validations
      if (await CommonUtils.isValueNull(messageObject.userId)) {
        LoggerFactory.getApplicationLogger.error(`UserId not provided!`);
        return new SignetixResultDto(null);
      }

      if (await CommonUtils.isValueNull(messageObject.chatId)) {
        LoggerFactory.getApplicationLogger.error(`ChatId not provided!`);
        return new SignetixResultDto(null);
      }

      // Perform soft delete
      const updatedMessages =
        await ServiceFactory.getMessageService.softDeleteMessages(
          { chatId: messageObject.chatId },
          {
            $addToSet: { deletedBy: messageObject.userId },
            updatedAt: new Date(),
          },
          mongooseSession
        );

      await ServiceFactory.getMongooseService.commitMongooseTransaction(
        mongooseSession
      );

      return new SignetixResultDto(updatedMessages);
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

  // Improved edit message method
  editMessage = async (request, response) => {
    try {
      //request validations
      const senderPhoneNumberValidation = await ExceptionHelper.validate(
        request.body.senderPhoneNumber,
        400,
        `senderPhoneNumber is required!`,
        response
      );

      if (senderPhoneNumberValidation) return senderPhoneNumberValidation;

      const messageIdValidation = await ExceptionHelper.validate(
        request.body.messageId,
        400,
        `messageId is not provided!`,
        response
      );

      if (messageIdValidation) return messageIdValidation;

      const newContentValidation = await ExceptionHelper.validate(
        request.body.newContent,
        400,
        `newContent is required!`,
        response
      );

      if (newContentValidation) return newContentValidation;

      const sender =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.senderPhoneNumber,
        });

      const senderUserObjectValidation = await ExceptionHelper.validate(
        sender,
        400,
        `senderPhoneNumber doesnt Exist in the user table!`,
        response
      );

      if (senderUserObjectValidation) return senderUserObjectValidation;

      const editOwnershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        sender._id,
        response,
        "You can only edit your own messages."
      );
      if (editOwnershipCheck) return editOwnershipCheck;

      const messageToEdit =
        await ServiceFactory.getMessageService.getDocumentByCustomFilters({
          _id: new mongoose.Types.ObjectId(request.body.messageId),
          senderId: sender._id,
        });

      const messageToEditValidation = await ExceptionHelper.validate(
        messageToEdit,
        400,
        `Message Doesn't Belong to the user!`,
        response
      );

      if (messageToEditValidation) return messageToEditValidation;

      // Check if message is deleted
      if (messageToEdit.isDeleted) {
        return response.status(400).json({
          message: "Cannot edit a deleted message",
        });
      }

      // Edit the message
      const updatedMessage = await ServiceFactory.getMessageService.editMessage(
        messageToEdit._id.toString(),
        request.body.newContent
      );

      return response.json({
        success: true,
        message: "Message updated successfully",
        updatedMessage,
      });
    } catch (exception) {
      return response.status(500).json({ error: exception.message });
    }
  };

  // Improved forward message method
  forwardMessage = async (request, response) => {
    try {
      // Validate input
      const senderPhoneNumberValidation = await ExceptionHelper.validate(
        request.body.senderPhoneNumber,
        400,
        `senderPhoneNumber is required!`,
        response
      );

      if (senderPhoneNumberValidation) return senderPhoneNumberValidation;

      const messageIdValidation = await ExceptionHelper.validate(
        request.body.messageId,
        400,
        `messageId is not provided!`,
        response
      );

      if (messageIdValidation) return messageIdValidation;

      const targetUserPhoneNumbersValidation = await ExceptionHelper.validate(
        request.body.targetUserPhoneNumbers,
        400,
        `targetUserPhoneNumbers is required! - it's an array [+902313124, +9014214125]`,
        response
      );

      if (targetUserPhoneNumbersValidation)
        return targetUserPhoneNumbersValidation;

      // Get sender user by phone number
      const sender =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.senderPhoneNumber,
        });

      const senderUserValidation = await ExceptionHelper.validate(
        sender,
        400,
        `senderPhoneNumber doesn't exist in the user table!`,
        response
      );

      if (senderUserValidation) return senderUserValidation;

      const forwardOwnershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        sender._id,
        response,
        "You can only forward messages as yourself."
      );
      if (forwardOwnershipCheck) return forwardOwnershipCheck;

      // Get message to forward by ID
      const messageToForward =
        await ServiceFactory.getMessageService.getDocumentById(
          request.body.messageId
        );

      const messageToForwardValidation = await ExceptionHelper.validate(
        messageToForward,
        400,
        `Message doesn't exist!`,
        response
      );

      if (messageToForwardValidation) return messageToForwardValidation;

      // Check if message is deleted
      if (messageToForward.isDeleted) {
        return response.status(400).json({
          error: "Cannot forward a deleted message",
        });
      }

      // Get target users by phone numbers
      const targetUsers =
        await ServiceFactory.getUserService.getDocumentsByCustomFilters({
          phoneNumber: { $in: request.body.targetUserPhoneNumbers },
        });

      if (targetUsers.length != request.body.targetUserPhoneNumbers.length) {
        return response.status(400).json({
          error:
            "Not all target phone numbers are registered in the user table!",
        });
      }

      const targetUserIds = targetUsers.map((user) => user._id.toString());
      const senderId = sender._id.toString();

      const senderBlocked = (sender.blockedUsers ?? []).map((id) =>
        id.toString()
      );
      const blockedPair =
        targetUserIds.some((id) => senderBlocked.includes(id)) ||
        targetUsers.some((user) =>
          (user.blockedUsers ?? []).some((id) => id.toString() === senderId)
        );
      if (blockedPair) {
        return response
          .status(403)
          .json({ error: "Messaging is unavailable with a blocked user." });
      }

      const existingChat =
        await ServiceFactory.getChatService.findChatByMemberIds([
          senderId,
          ...targetUserIds,
        ]);

      let chatId;

      if (existingChat) {
        chatId = existingChat._id.toString();
        await ServiceFactory.getChatService.updateChatActivity(chatId);
      } else {
        const newChat = await ServiceFactory.getChatService.saveDocument({
          mainUserId: senderId,
          participants: targetUserIds,
          lastActivity: new Date(),
        });

        chatId = Array.isArray(newChat)
          ? newChat[0]._id.toString()
          : newChat._id.toString();
      }

      const forwardedMessage =
        await ServiceFactory.getMessageService.saveDocument({
          senderId: senderId,
          receiverIds: targetUserIds,
          chatId: chatId,
          content: messageToForward.content,
          mediaId: messageToForward.mediaId,
          mediaUrl: messageToForward.mediaUrl,
          mediaType: messageToForward.mediaType,
        });

      const savedForward = Array.isArray(forwardedMessage)
        ? forwardedMessage[0]
        : forwardedMessage;

      NotificationController.sendToUserIds(targetUserIds, {
        title: sender.name,
        body: savedForward.content || "Forwarded an attachment",
        chatId,
      });

      return response.json({
        success: true,
        message: "Message forwarded successfully",
        forwardedMessage: savedForward,
        chatId,
      });
    } catch (exception) {
      return response.status(500).json({ error: exception.message });
    }
  };

  // Improved pin message method
  pinMessage = async (request, response) => {
    try {
      const userPhoneNumberValidation = await ExceptionHelper.validate(
        request.body.userPhoneNumber,
        400,
        `userPhoneNumber is required!`,
        response
      );

      if (userPhoneNumberValidation) return userPhoneNumberValidation;

      const messageIdValidation = await ExceptionHelper.validate(
        request.body.messageId,
        400,
        `messageId is not provided!`,
        response
      );

      if (messageIdValidation) return messageIdValidation;

      const isPinnedValidation = await ExceptionHelper.validate(
        request.body.isPinned !== undefined,
        400,
        `isPinned (boolean) is required!`,
        response
      );

      if (isPinnedValidation) return isPinnedValidation;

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

      // Get message by ID
      const message = await ServiceFactory.getMessageService.getDocumentById(
        request.body.messageId
      );

      const messageValidation = await ExceptionHelper.validate(
        message,
        400,
        `Message doesn't exist!`,
        response
      );

      if (messageValidation) return messageValidation;

      // Check if message is deleted
      if (message.isDeleted) {
        return response.status(400).json({
          error: "Cannot pin a deleted message",
        });
      }

      const pinOwnershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        user._id,
        response,
        "You can only pin messages as yourself."
      );
      if (pinOwnershipCheck) return pinOwnershipCheck;

      // Get the chat
      const chat = await ServiceFactory.getChatService.getDocumentById(
        message.chatId
      );

      if (!chat) {
        return response.status(404).json({
          error: "Chat not found",
        });
      }

      const isUserPartOfChat =
        chat.mainUserId.toString() === user._id.toString() ||
        chat.participants.some((p) => p.toString() === user._id.toString());

      if (!isUserPartOfChat) {
        return response.status(403).json({
          error: "User is not part of this chat",
        });
      }

      // Update pin status
      await ServiceFactory.getMessageService.pinMessage(
        message._id.toString(),
        request.body.isPinned
      );

      return response.json({
        success: true,
        message: request.body.isPinned
          ? "Message pinned successfully"
          : "Message unpinned successfully",
        messageId: message._id.toString(),
        isPinned: request.body.isPinned,
      });
    } catch (exception) {
      return response.status(500).json({ error: exception.message });
    }
  };

  // Improved toggle message read status method
  toggleMessageReadStatus = async (request, response) => {
    try {
      const userPhoneNumberValidation = await ExceptionHelper.validate(
        request.body.userPhoneNumber,
        400,
        `userPhoneNumber is required!`,
        response
      );

      if (userPhoneNumberValidation) return userPhoneNumberValidation;

      const messageIdValidation = await ExceptionHelper.validate(
        request.body.messageId,
        400,
        `messageId is not provided!`,
        response
      );

      if (messageIdValidation) return messageIdValidation;

      const isReadValidation = await ExceptionHelper.validate(
        request.body.isRead !== undefined,
        400,
        `isRead (boolean) is required!`,
        response
      );

      if (isReadValidation) return isReadValidation;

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

      // Get message by ID
      const message = await ServiceFactory.getMessageService.getDocumentById(
        request.body.messageId
      );

      const messageValidation = await ExceptionHelper.validate(
        message,
        400,
        `Message doesn't exist!`,
        response
      );

      if (messageValidation) return messageValidation;

      // Check if message is deleted
      if (message.isDeleted) {
        return response.status(400).json({
          error: "Cannot change read status of a deleted message",
        });
      }

      const readOwnershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        user._id,
        response,
        "You can only change read status as yourself."
      );
      if (readOwnershipCheck) return readOwnershipCheck;

      const isUserReceiver = message.receiverIds.some(
        (id) => id.toString() === user._id.toString()
      );

      if (!isUserReceiver) {
        return response.status(403).json({
          error: "User is not a receiver of this message",
        });
      }

      // Update read status
      const updatedMessage =
        await ServiceFactory.getMessageService.updateDocument(
          { _id: message._id },
          { isRead: request.body.isRead }
        );

      return response.json({
        success: true,
        message: request.body.isRead
          ? "Message marked as read"
          : "Message marked as unread",
        messageId: message._id.toString(),
        isRead: request.body.isRead,
      });
    } catch (exception) {
      return response.status(500).json({ error: exception.message });
    }
  };

  // Get unread message count
  getUnreadMessageCount = async (request, response) => {
    try {
      const userPhoneNumberValidation = await ExceptionHelper.validate(
        request.params.userPhoneNumber,
        400,
        `userPhoneNumber is required!`,
        response
      );

      if (userPhoneNumberValidation) return userPhoneNumberValidation;

      const chatIdProvided = request.params.chatId !== undefined;

      // Get user
      const user =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.params.userPhoneNumber,
        });

      const userValidation = await ExceptionHelper.validate(
        user,
        400,
        `userPhoneNumber doesn't exist in the user table!`,
        response
      );

      if (userValidation) return userValidation;

      const unreadOwnershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        user._id,
        response,
        "You can only read your own unread counts."
      );
      if (unreadOwnershipCheck) return unreadOwnershipCheck;

      // Get unread count
      if (chatIdProvided) {
        const unreadCount =
          await ServiceFactory.getMessageService.getUnreadMessageCount(
            request.params.chatId,
            user._id.toString()
          );

        return response.json({
          chatId: request.params.chatId,
          unreadCount,
        });
      } else {
        // Get all chats for user
        const chatsQuery =
          ServiceFactory.getChatService.getDocumentsByCustomFiltersQuery({
            $or: [
              { mainUserId: user._id.toString() },
              { participants: user._id.toString() },
            ],
          });

        const chats = await chatsQuery.lean();

        // Get unread counts for each chat
        const unreadCounts = await Promise.all(
          chats.map(async (chat) => {
            const count =
              await ServiceFactory.getMessageService.getUnreadMessageCount(
                chat._id.toString(),
                user._id.toString()
              );

            return {
              chatId: chat._id.toString(),
              unreadCount: count,
            };
          })
        );

        return response.json({
          totalUnreadCount: unreadCounts.reduce(
            (sum, item) => sum + item.unreadCount,
            0
          ),
          chatUnreadCounts: unreadCounts,
        });
      }
    } catch (exception) {
      return response.status(500).json({ error: exception.message });
    }
  };

  // Get threaded replies for a message
  getMessageReplies = async (request, response) => {
    try {
      const messageIdValidation = await ExceptionHelper.validate(
        request.params.messageId,
        400,
        `messageId is not provided!`,
        response
      );

      if (messageIdValidation) return messageIdValidation;

      // Get the parent message
      const parentMessage =
        await ServiceFactory.getMessageService.getDocumentById(
          request.params.messageId
        );

      const parentMessageValidation = await ExceptionHelper.validate(
        parentMessage,
        400,
        `Parent message doesn't exist!`,
        response
      );

      if (parentMessageValidation) return parentMessageValidation;

      // Get all replies to this message
      const replies =
        await ServiceFactory.getMessageService.getRepliesForMessage(
          parentMessage._id.toString()
        );

      return response.json({
        parentMessage,
        replies,
        totalReplies: replies.length,
      });
    } catch (exception) {
      return response.status(500).json({ error: exception.message });
    }
  };

  //event database post methods
  async postMessageToDb(
    mainUserPhoneNumber,
    targetPhoneNumbers,
    message,
    chatId,
    replyToId = null
  ) {
    try {
      const mainUser =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: mainUserPhoneNumber,
        });

      if (await CommonUtils.isValueNull(mainUser)) {
        LoggerFactory.getApplicationLogger.error(
          `Main user phone number ${mainUserPhoneNumber} not found in database`
        );

        return null;
      }

      const targetUsers =
        await ServiceFactory.getUserService.getDocumentsByCustomFilters({
          phoneNumber: { $in: targetPhoneNumbers },
        });

      if (targetUsers.length != targetPhoneNumbers.length) {
        LoggerFactory.getApplicationLogger.error(
          `Not all target phone numbers exist in the database: ${targetPhoneNumbers}`
        );

        return null;
      }

      const targetUserIds = targetUsers.map((user) => user._id.toString());
      const mainUserId = mainUser._id.toString();

      // Update chat's last activity timestamp
      await ServiceFactory.getChatService.updateChatActivity(chatId);

      // Prepare message data
      const messageData = {
        senderId: mainUserId,
        receiverIds: targetUserIds,
        chatId: chatId,
        content: message,
      };

      // Add reply reference if this is a reply
      if (replyToId) {
        try {
          // Verify the replyToId exists
          const replyToMessage =
            await ServiceFactory.getMessageService.getDocumentById(replyToId);

          if (replyToMessage) {
            // Verify that the reply message belongs to the same chat
            if (replyToMessage.chatId.toString() === chatId) {
              messageData.replyToId = replyToId;
            } else {
              LoggerFactory.getApplicationLogger.error(
                `Cannot reply to a message from a different chat. Message ${replyToId} belongs to chat ${replyToMessage.chatId} but attempted in chat ${chatId}`
              );
            }
          } else {
            LoggerFactory.getApplicationLogger.error(
              `Attempted to reply to non-existent message with ID: ${replyToId}`
            );
          }
        } catch (error) {
          LoggerFactory.getApplicationLogger.error(
            `Error processing reply: ${error.message}`
          );
        }
      }

      return await ServiceFactory.getMessageService.saveDocument(messageData);
    } catch (error) {
      LoggerFactory.getApplicationLogger.error(
        `Error in postMessageToDb: ${error.message}`
      );
      return null;
    }
  }
}

module.exports = MessageController;
