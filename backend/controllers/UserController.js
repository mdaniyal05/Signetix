const ServiceFactory = require("../factories/serviceFactory.js");
const LoggerFactory = require("../factories/loggerFactory.js");
const Encrypt = require("../utilities/encrypt.js");
const ExceptionHelper = require("../exception/ExceptionHelper.js");
const AuthorizationHelper = require("../exception/AuthorizationHelper.js");
const EventDispatcher = require("../events/eventDispatcher.js");
const SignetixException = require("../exception/SignetixException.js");
const ControllerConstants = require("../constants/controllerConstants.js");
const EventConstants = require("../constants/eventConstants.js");
const UpdateUserDto = require("../dtos/UpdateUserDto.js");
const SignetixResultDto = require("../dtos/SignetixResultDto.js");
const ManagerFactory = require("../factories/managerFactory.js");
const CommonConstants = require("../constants/commonConstants.js");
const CommonUtils = require("../utilities/commonUtils.js");

class UserController {
  #saltRoundForEncryption = null;

  constructor() {
    this.#saltRoundForEncryption =
      ControllerConstants.SALT_ROUND_FOR_USERS_CONTROLLER;
  }

  //Get a single User by PhoneNumber
  getUserByPhoneNumber = async (request, response) => {
    try {
      LoggerFactory.getApplicationLogger.info(
        `Fetching the user with the Phone Number ${request.params.phoneNumber}`
      );

      const phoneNumber = request.params.phoneNumber;

      const user =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: phoneNumber,
        });

      const userValidation = await ExceptionHelper.validate(
        user,
        400,
        `User does not exist in the database`,
        response
      );

      if (userValidation) return userValidation;

      const userAuthenticationResult =
        await this.#getUserAuthenticationRecord(user);

      if (userAuthenticationResult.exception) {
        return response
          .status(userAuthenticationResult.exception.status)
          .json(userAuthenticationResult.exception.loadResult());
      }

      const authRecord =
        userAuthenticationResult.data[CommonConstants.ZERO_INDEX];
      const { password, blockedUsers, pushSubscriptions, ...safeUser } =
        user.toObject();

      const finalUser = {
        ...safeUser,
        userAuthenticationRecord: authRecord
          ? { userId: authRecord.userId, isVerified: authRecord.isVerified }
          : null,
      };

      response.json(finalUser);
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };

  login = async (request, response) => {
    try {
      const identifier =
        request.body.identifier ??
        request.body.phoneNumber ??
        request.body.email;

      const identifierValidation = await ExceptionHelper.validate(
        identifier,
        400,
        `phoneNumber or email is not provided.`,
        response
      );

      if (identifierValidation) return identifierValidation;

      const passwordValidation = await ExceptionHelper.validate(
        request.body.password,
        400,
        `password is not provided.`,
        response
      );

      if (passwordValidation) return passwordValidation;

      const normalizedIdentifier = identifier.toString().trim();

      const user =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          $or: [
            { phoneNumber: normalizedIdentifier },
            { email: normalizedIdentifier.toLowerCase() },
          ],
        });

      const userValidation = await ExceptionHelper.validate(
        user,
        400,
        `User does not exist in the database`,
        response
      );

      if (userValidation) return userValidation;
      const doesPasswordMatch = await Encrypt.compare(
        request.body.password,
        user.password
      );

      if (!doesPasswordMatch) {
        const signetixException = new SignetixException(
          401,
          `Passwords don't match!`
        );

        return response
          .status(signetixException.status)
          .json(signetixException.loadResult());
      }

      //generate tokens
      const tokens = await ManagerFactory.getJwtManager().generateTokens(
        user._id.toString()
      );

      const userAuthenticationRecord = await EventDispatcher.dispatchEvent(
        EventConstants.USER_AUTHENTICATION_UPDATE_EVENT,
        { userId: user._id.toString(), refreshToken: tokens.refreshToken }
      );

      const finalUser = {
        ...user.toObject(),
        userAuthenticationRecord:
          userAuthenticationRecord[CommonConstants.FIRST_ENTRY].data,
        accessToken: tokens.accessToken,
      };

      response.json(finalUser);
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };

  //Creates a user
  createUser = async (request, response) => {
    var mongooseSession = null;

    try {
      mongooseSession =
        await ServiceFactory.getMongooseService.getMongooseSession();
      await ServiceFactory.getMongooseService.startMongooseTransaction(
        mongooseSession
      );

      const newUser = request.body;
      const nameValidation = await ExceptionHelper.validate(
        newUser.name,
        400,
        `name is not provided.`,
        response
      );

      if (nameValidation) return nameValidation;

      const phoneNumberValidation = await ExceptionHelper.validate(
        newUser.phoneNumber,
        400,
        `phoneNumber is not provided.`,
        response
      );

      if (phoneNumberValidation) return phoneNumberValidation;

      const emailValidation = await ExceptionHelper.validate(
        newUser.email,
        400,
        `email is not provided (required for OTP verification).`,
        response
      );

      if (emailValidation) return emailValidation;

      const passwordValidation = await ExceptionHelper.validate(
        newUser.password,
        400,
        `password is not provided.`,
        response
      );

      if (passwordValidation) return passwordValidation;
      //encrypt password
      newUser.password = await Encrypt.encrypt(
        this.#saltRoundForEncryption,
        newUser.password
      );

      const userObject = await ServiceFactory.getUserService.saveDocument(
        newUser,
        mongooseSession
      );

      const onlyUserObject =
        userObject[ControllerConstants.ZERO_INDEX].toObject();

      //Generate access/refresh tokens
      const tokens = await ManagerFactory.getJwtManager().generateTokens(
        onlyUserObject._id.toString()
      );

      EventDispatcher.dispatchEvent(
        EventConstants.ACCESSIBILITY_SETTINGS_EVENT,
        onlyUserObject._id.toString()
      );

      const userAuthenticationRecord = await EventDispatcher.dispatchEvent(
        EventConstants.USER_AUTHENTICAITON_EVENT,
        {
          userId: onlyUserObject._id.toString(),
          refreshToken: tokens.refreshToken,
        }
      );

      const finalUser = {
        ...onlyUserObject,
        userAuthenticationRecord:
          userAuthenticationRecord[CommonConstants.FIRST_ENTRY].data,
        accessToken: tokens.accessToken,
      };

      //commit the transaction
      await ServiceFactory.getMongooseService.commitMongooseTransaction(
        mongooseSession
      );

      response.json(finalUser);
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

  //updates a user
  updateUser = async (request, response) => {
    var mongooseSession = null;

    try {
      mongooseSession =
        await ServiceFactory.getMongooseService.getMongooseSession();
      await ServiceFactory.getMongooseService.startMongooseTransaction(
        mongooseSession
      );

      const phoneNumberValidation = await ExceptionHelper.validate(
        request.body.phoneNumber,
        400,
        `phoneNumber is not provided in the request.`,
        response
      );

      if (phoneNumberValidation) return phoneNumberValidation;

      const existingUserObject =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.phoneNumber,
        });

      const userObjectValidation = await ExceptionHelper.validate(
        existingUserObject,
        400,
        `No such user exists with the phoneNumber: ${request.body.phoneNumber}`,
        response
      );

      if (userObjectValidation) return userObjectValidation;

      const ownershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        existingUserObject._id,
        response,
        "You can only update your own profile."
      );
      if (ownershipCheck) {
        await ServiceFactory.getMongooseService.abandonMongooseTransaction(
          mongooseSession
        );
        return ownershipCheck;
      }

      const updateUserDto = new UpdateUserDto(
        existingUserObject._id.toString(),
        request.body?.name,
        request.body?.phoneNumber,
        request.body?.password,
        request.body?.profilePicture,
        request.body?.profileStatus
      );

      if (updateUserDto.password != null) {
        updateUserDto.password = await Encrypt.encrypt(
          this.#saltRoundForEncryption,
          updateUserDto.password
        );
      }

      LoggerFactory.getApplicationLogger.info(
        `Updating the userData with the id: ${updateUserDto.userId}`
      );

      const updatedUserData =
        await ServiceFactory.getUserService.updateDocument(
          {
            _id: updateUserDto.userId,
          },
          {
            name:
              updateUserDto.name == null
                ? existingUserObject.name
                : updateUserDto.name,
            phoneNumber:
              updateUserDto.phoneNumber == null
                ? existingUserObject.phoneNumber
                : updateUserDto.phoneNumber,
            password:
              updateUserDto.password == null
                ? existingUserObject.password
                : updateUserDto.password,
            profilePicture:
              updateUserDto.profilePicture == null
                ? existingUserObject.profilePicture
                : updateUserDto.profilePicture,
            profileStatus:
              updateUserDto.profileStatus == null
                ? existingUserObject.profileStatus
                : updateUserDto.profileStatus,

            updatedAt: Date.now(),
          },
          mongooseSession
        );

      //commit the transaction
      await ServiceFactory.getMongooseService.commitMongooseTransaction(
        mongooseSession
      );

      response.json(updatedUserData);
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

  toggleBlock = async (request, response) => {
    try {
      const targetValidation = await ExceptionHelper.validate(
        request.body.targetPhoneNumber,
        400,
        `targetPhoneNumber is required!`,
        response
      );
      if (targetValidation) return targetValidation;

      const actor =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.phoneNumber,
        });
      const actorValidation = await ExceptionHelper.validate(
        actor,
        400,
        `phoneNumber doesn't exist in the user table!`,
        response
      );
      if (actorValidation) return actorValidation;

      const ownershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        actor._id,
        response,
        "You can only manage your own block list."
      );
      if (ownershipCheck) return ownershipCheck;

      const target =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: request.body.targetPhoneNumber,
        });
      const targetUserValidation = await ExceptionHelper.validate(
        target,
        400,
        `targetPhoneNumber doesn't exist in the user table!`,
        response
      );
      if (targetUserValidation) return targetUserValidation;

      const targetId = target._id.toString();
      const blocked = (actor.blockedUsers ?? []).map((id) => id.toString());
      const next = request.body.block
        ? [...new Set([...blocked, targetId])]
        : blocked.filter((id) => id !== targetId);

      await ServiceFactory.getUserService.updateDocument(
        { _id: actor._id },
        { blockedUsers: next }
      );

      response.json({ blockedUsers: next });
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };

  getBlockedUsers = async (request, response) => {
    try {
      const user = await ServiceFactory.getUserService
        .getDocumentByCustomFiltersQuery({
          phoneNumber: request.params.phoneNumber,
        })
        .populate({
          path: "blockedUsers",
          select: "name phoneNumber profilePicture",
        })
        .lean();

      if (user == null) {
        return response.status(400).json({
          error: `No such user exists with the phoneNumber: ${request.params.phoneNumber}`,
        });
      }

      const ownershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        user._id,
        response,
        "You can only view your own block list."
      );
      if (ownershipCheck) return ownershipCheck;

      response.json(user.blockedUsers ?? []);
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };

  async getUserIds(phoneNumbers) {
    var mongooseSession = null;

    var userIds = [];

    try {
      mongooseSession =
        await ServiceFactory.getMongooseService.getMongooseSession();

      await ServiceFactory.getMongooseService.startMongooseTransaction(
        mongooseSession
      );

      if (
        (await CommonUtils.isValueNull(phoneNumbers)) ||
        phoneNumbers.length == 0
      ) {
        LoggerFactory.getApplicationLogger.error(
          `phoneNumbers are either null or the array does not contain any valid data`
        );

        return new SignetixResultDto(userIds);
      }

      for (var i = 0; i < phoneNumbers.length; i++) {
        const user =
          await ServiceFactory.getUserService.getDocumentByCustomFilters(
            { phoneNumber: phoneNumbers[i] },
            mongooseSession
          );

        if (user == null) {
          continue;
        }
        userIds.push(user._id.toString());
      }

      return new SignetixResultDto(userIds);
    } catch (exception) {
      await ServiceFactory.getMongooseService.abandonMongooseTransaction(
        mongooseSession
      );

      const signetixException = new SignetixException(
        500,
        `Exception Occured: ${exception.message}`
      );

      return new SignetixResultDto(null, SignetixException);
    }
  }

  async #getUserAuthenticationRecord(user) {
    const userAuthenticationRecord =
      await ServiceFactory.getUserAuthenticationService.getDocumentByCustomFilters(
        {
          userId: user._id.toString(),
        }
      );

    const userAuthenticationRecordValidation = await ExceptionHelper.validate(
      userAuthenticationRecord,
      400,
      `UserAuthentication does not exist for the user: ${user._id.toString()}`
    );

    if (userAuthenticationRecordValidation) {
      return new SignetixResultDto(null, SignetixException);
    }

    return new SignetixResultDto(userAuthenticationRecord);
  }
}

module.exports = UserController;
