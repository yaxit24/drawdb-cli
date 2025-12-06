-- MySQL test fixture

CREATE TABLE IF NOT EXISTS `users` (
	`id` INTEGER NOT NULL AUTO_INCREMENT,
	`username` VARCHAR(255) NOT NULL UNIQUE,
	`email` VARCHAR(255) NOT NULL,
	`status` ENUM('active', 'inactive', 'pending') DEFAULT 'active',
	`created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY(`id`)
) COMMENT='User accounts table';

CREATE TABLE IF NOT EXISTS `posts` (
	`id` INTEGER NOT NULL AUTO_INCREMENT,
	`user_id` INTEGER NOT NULL,
	`title` VARCHAR(255) NOT NULL,
	`content` TEXT,
	`published` BOOLEAN DEFAULT false,
	`created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY(`id`)
);

CREATE INDEX `posts_user_idx`
ON `posts` (`user_id`);

CREATE UNIQUE INDEX `posts_title_idx`
ON `posts` (`title`);

CREATE TABLE IF NOT EXISTS `comments` (
	`id` INTEGER NOT NULL AUTO_INCREMENT,
	`post_id` INTEGER NOT NULL,
	`user_id` INTEGER NOT NULL,
	`content` TEXT NOT NULL,
	`created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
	PRIMARY KEY(`id`)
);

ALTER TABLE `posts`
ADD FOREIGN KEY(`user_id`) REFERENCES `users`(`id`)
ON UPDATE NO ACTION ON DELETE CASCADE;

ALTER TABLE `comments`
ADD FOREIGN KEY(`post_id`) REFERENCES `posts`(`id`)
ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE `comments`
ADD FOREIGN KEY(`user_id`) REFERENCES `users`(`id`)
ON UPDATE NO ACTION ON DELETE NO ACTION;
