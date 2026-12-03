const SignetixException = require("../exception/SignetixException");
const ServiceFactory = require("../factories/serviceFactory.js");
const AuthorizationHelper = require("../exception/AuthorizationHelper.js");

class ContactController {
  constructor() {}

  //get all Contacts by Id
  getAllContactsByPhoneNumber = async (request, response) => {
    try {
      if (request.params.phoneNumber == null) {
        const signetixException = new SignetixException(
          400,
          "phoneNumber Parameter is required"
        );

        return response
          .status(signetixException.status)
          .json(signetixException.loadResult());
      }

      const userPhoneNumber = request.params.phoneNumber;

      const user =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: userPhoneNumber,
        });

      if (user == null) {
        const signetixException = new SignetixException(
          400,
          "User Doesn't Exist!"
        );

        return response
          .status(signetixException.status)
          .json(signetixException.loadResult());
      }

      const ownershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        user._id,
        response,
        "You can only view your own contacts."
      );
      if (ownershipCheck) return ownershipCheck;

      //in future use aggregates, better and powerful!
      const contactsQuery =
        ServiceFactory.getContactService.getDocumentsByCustomFiltersQuery({
          userId: user._id,
        });

      const populatedContacts = await contactsQuery
        .populate({
          path: "contactUserId",
          select: "name phoneNumber profilePicture",
        })
        .lean();

      response.json(populatedContacts);
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };

  updateContactByCustomFilter = async (request, response) => {
    try {
      const filters = request.body.filters;
      const fieldsToUpdate = request.body.fieldsToUpdate;

      if (filters == null || fieldsToUpdate == null) {
        const signetixException = new SignetixException(
          400,
          "Filters and FieldsToUpdate fields are required"
        );

        return response
          .status(signetixException.status)
          .json(signetixException.loadResult());
      }
      const contact = await ServiceFactory.getContactService.updateDocument(
        { ...filters, userId: request.authUserId },
        fieldsToUpdate
      );

      response.json(contact);
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };

  updateAllContactsById = async (request, response) => {
    try {
      const fieldsToUpdateArray = request.body.fieldsToUpdate;
      const id = request.params.id;

      if (fieldsToUpdateArray == null || id == null) {
        const signetixException = new SignetixException(
          400,
          "Id and FieldsToUpdate fields are required"
        );

        return response
          .status(signetixException.status)
          .json(signetixException.loadResult());
      }

      const updatedContacts = await Promise.all(
        fieldsToUpdateArray.map(async (fields) => {
          return await ServiceFactory.getContactService.updateDocument(
            { id, userId: request.authUserId },
            fields
          );
        })
      );

      response.json(updatedContacts);
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };

  createContact = async (request, response) => {
    try {
      const userPhoneNumber = request.body.userPhoneNumber;
      const contacts = request.body.contacts;

      if (userPhoneNumber == null || contacts == null || contacts.length == 0) {
        const signetixException = new SignetixException(
          400,
          "userPhoneNumber and contacts are required. Either the array is null or empty or the userPhoneNumber is not provided. Please check!"
        );

        return response
          .status(signetixException.status)
          .json(signetixException.loadResult());
      }

      const mainUser =
        await ServiceFactory.getUserService.getDocumentByCustomFilters({
          phoneNumber: userPhoneNumber,
        });

      if (mainUser == null) {
        const signetixException = new SignetixException(
          400,
          `No Such user exists with the phoneNumber : ${userPhoneNumber}!`
        );

        return response
          .status(signetixException.status)
          .json(signetixException.loadResult());
      }

      const ownershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        mainUser._id,
        response,
        "You can only edit your own contacts."
      );
      if (ownershipCheck) return ownershipCheck;

      //User Ids from the given contact numbers
      const contactUsers =
        await ServiceFactory.getUserService.getDocumentsByCustomFilters({
          phoneNumber: { $in: contacts },
        });

      const newContactUserIds = contactUsers.map((user) => user._id.toString());

      //Existing contact numbers for the main user
      const existingContacts =
        ServiceFactory.getContactService.getDocumentsByCustomFiltersQuery({
          userId: mainUser._id,
        });

      const populatedContacts = await existingContacts
        .populate({
          path: "contactUserId",
          select: "phoneNumber",
        })
        .lean();

      const existingUserIds = populatedContacts.map((contact) =>
        contact.contactUserId._id.toString()
      );

      //contacts to delete
      const contactsToDelete = populatedContacts
        .filter(
          (contact) =>
            !newContactUserIds.includes(contact.contactUserId._id.toString())
        )
        .map((contact) => contact._id);

      //contacts to add - validation is left ,what if the userId doesn't even exist in the user table!
      const contactsToAdd = newContactUserIds
        .filter(
          (userId) =>
            !existingUserIds.includes(userId) && mainUser._id != userId
        ) //to tackle the user inserting his/her own contact...
        .map((userId) => ({
          userId: mainUser._id,
          contactUserId: userId,
          status: true,
        }));

      if (contactsToDelete.length > 0) {
        await ServiceFactory.getContactService.deleteDocuments({
          _id: { $in: contactsToDelete },
        });
      }

      if (contactsToAdd.length > 0) {
        await ServiceFactory.getContactService.saveDocuments(contactsToAdd);
      }

      response.json({
        message: "Contacts Updated successfully",
        added: contactsToAdd.length,
        removed: contactsToDelete.length,
      });
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };

  deleteContactByIds = async (request, response) => {
    try {
      const userId = request.body.userId;
      const targetUserId = request.body.targetUserId;

      if (targetUserId == null || userId == null) {
        const signetixException = new SignetixException(
          400,
          "targetUserId and userId fields are required"
        );

        return response
          .status(signetixException.status)
          .json(signetixException.loadResult());
      }

      const ownershipCheck = AuthorizationHelper.enforceOwnership(
        request,
        userId,
        response,
        "You can only delete your own contacts."
      );
      if (ownershipCheck) return ownershipCheck;

      const deletedContact =
        await ServiceFactory.getContactService.deleteDocument({
          userId: userId,
          contactUserId: targetUserId,
        });

      response.json(deletedContact);
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };

  //Get single Contact
  getContactById = async (request, response) => {
    try {
      const contactId = request.params.id;

      const contact =
        await ServiceFactory.getContactService.getDocument(contactId);

      response.json(contact);
    } catch (exception) {
      response.status(500).json({ error: exception.message });
    }
  };
}

module.exports = ContactController;
